// Standalone read-only SwiftUI companion. Create a fresh iOS 17 target and
// replace its generated Swift entry point with this file. See README.md.
import SwiftUI
import HealthKit
import UniformTypeIdentifiers

@main
struct PulsoHealthApp: App {
    var body: some Scene {
        WindowGroup { ExportScreen() }
    }
}

private enum Metric: String, CaseIterable, Identifiable {
    case weight = "Peso"
    case waist = "Cintura"
    case rest = "Pulso en reposo"
    case hr = "Pulso"
    case sleep = "Sueño"
    case bp = "Presión arterial"
    case vo2 = "Capacidad aeróbica"
    case steps = "Pasos"
    case energy = "Energía activa"

    var id: String { rawValue }

    struct Field {
        let name: String
        let sample: HKSampleType
        let unit: HKUnit?
        let label: String?
    }

    var fields: [Field] {
        func q(_ name: String, _ id: HKQuantityTypeIdentifier, _ unit: HKUnit, _ label: String) -> Field {
            Field(name: name, sample: HKQuantityType(id), unit: unit, label: label)
        }
        let bpm = HKUnit.count().unitDivided(by: .minute())
        switch self {
        case .weight: return [q("weight", .bodyMass, .gramUnit(with: .kilo), "kg")]
        case .waist: return [q("waist", .waistCircumference, .meterUnit(with: .centi), "cm")]
        case .rest: return [q("rest", .restingHeartRate, bpm, "bpm")]
        case .hr: return [q("hr", .heartRate, bpm, "bpm")]
        case .steps: return [q("steps", .stepCount, .count(), "count")]
        case .energy: return [q("energy", .activeEnergyBurned, .kilocalorie(), "kcal")]
        case .vo2:
            let unit = HKUnit.literUnit(with: .milli)
                .unitDivided(by: .gramUnit(with: .kilo)).unitDivided(by: .minute())
            return [q("vo2", .vo2Max, unit, "mL/kg/min")]
        case .bp:
            // The reader pairs these only when the source and instant agree.
            return [q("sys", .bloodPressureSystolic, .millimeterOfMercury(), "mmHg"),
                    q("dia", .bloodPressureDiastolic, .millimeterOfMercury(), "mmHg")]
        case .sleep:
            return [Field(name: "sleep", sample: HKCategoryType(.sleepAnalysis), unit: nil, label: nil)]
        }
    }
}

private struct ExportFile: FileDocument {
    static var readableContentTypes: [UTType] { [.json] }
    let bytes: Data
    init(bytes: Data) { self.bytes = bytes }
    init(configuration: ReadConfiguration) throws {
        throw CocoaError(.fileReadUnsupportedScheme)
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: bytes)
    }
}

private enum ReadProblem: Error {
    case unavailable, tooLarge, noResults
}

@MainActor
private final class HealthReader: ObservableObject {
    private let store = HKHealthStore()
    private let maxCount = 35_000

    private func samples(_ field: Metric.Field, _ from: Date, _ to: Date, limit: Int) async throws -> [HKSample] {
        let predicate = HKQuery.predicateForSamples(withStart: from, end: to, options: [])
        let sort = NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)
        return try await withCheckedThrowingContinuation { continuation in
            let query = HKSampleQuery(sampleType: field.sample, predicate: predicate,
                                      limit: limit, sortDescriptors: [sort]) { _, rows, error in
                if let failure = error {
                    continuation.resume(throwing: failure)
                } else {
                    continuation.resume(returning: rows ?? [])
                }
            }
            store.execute(query)
        }
    }

    func prepare(_ selected: Set<Metric>, days: Int) async throws -> (ExportFile, Int) {
        guard HKHealthStore.isHealthDataAvailable() else { throw ReadProblem.unavailable }
        let fields = Metric.allCases.filter { selected.contains($0) }.flatMap { $0.fields }
        let types = Set<HKObjectType>(fields.map { $0.sample as HKObjectType })
        try await store.requestAuthorization(toShare: Set<HKSampleType>(), read: types)
        let now = Date()
        let calendar = Calendar.current
        guard let from = calendar.date(byAdding: .day, value: 1-days,
                                       to: calendar.startOfDay(for: now)) else { throw ReadProblem.unavailable }
        let format = ISO8601DateFormatter()
        format.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        var sources: [HKSource: Int] = [:]
        var records: [[String: Any]] = []
        for field in fields {
            let start = field.name == "sleep" ? (calendar.date(byAdding: .day, value: -1, to: from) ?? from) : from
            let rows = try await samples(field, start, now, limit: maxCount-records.count+1)
            guard records.count + rows.count <= maxCount else { throw ReadProblem.tooLarge }
            for sample in rows {
                let value: Any
                if let quantity = sample as? HKQuantitySample, let unit = field.unit {
                    guard sample.startDate >= from, quantity.quantity.is(compatibleWith: unit) else { continue }
                    let number = quantity.quantity.doubleValue(for: unit)
                    guard number.isFinite else { continue }
                    value = number
                } else if let state = sample as? HKCategorySample,
                          let phase = HKCategoryValueSleepAnalysis(rawValue: state.value) {
                    switch phase {
                    case .asleepCore, .asleepDeep, .asleepREM, .asleepUnspecified: value = "asleep"
                    case .awake: value = "awake"
                    default: continue
                    }
                } else { continue }
                let src = sample.sourceRevision.source
                let ordinal = sources[src] ?? sources.count
                sources[src] = ordinal
                let zone = sample.metadata?[HKMetadataKeyTimeZone] as? String
                format.timeZone = zone.flatMap { TimeZone(identifier: $0) } ?? .current
                var row: [String: Any] = [
                    "type": field.name, "start": format.string(from: sample.startDate),
                    "end": format.string(from: sample.endDate), "value": value,
                    "source": "s\(ordinal)"
                ]
                if let unit = field.label { row["unit"] = unit }
                records.append(row)
            }
        }
        guard !records.isEmpty else { throw ReadProblem.noResults }
        let bytes = try JSONSerialization.data(withJSONObject: ["records": records], options: [.withoutEscapingSlashes])
        guard bytes.count <= 8 * 1024 * 1024 else { throw ReadProblem.tooLarge }
        return (ExportFile(bytes: bytes), records.count)
    }
}

private struct ExportScreen: View {
    @StateObject private var reader = HealthReader()
    @State private var selected: Set<Metric> = []
    @State private var days = 7
    @State private var working = false
    @State private var message = ""
    @State private var document: ExportFile?
    @State private var saving = false

    var body: some View {
        NavigationStack {
            Form {
                Section("Periodo") {
                    Picker("Incluye hoy", selection: $days) {
                        ForEach([1, 7, 14, 30], id: \.self) { n in
                            Text(n == 1 ? "Hoy" : "\(n) días").tag(n)
                        }
                    }
                }
                Section {
                    ForEach(Metric.allCases) { item in
                        Toggle(item.rawValue, isOn: Binding(get: {
                            selected.contains(item)
                        }, set: { on in
                            if on { selected.insert(item) } else { selected.remove(item) }
                        }))
                    }
                } header: {
                    Text("Solo lectura")
                } footer: {
                    Text("Elige pulso y sueño juntos para identificar las mediciones dormido. Sueño incluye un día adicional al inicio para reconstruir la primera noche.")
                }
                Section {
                    Button("Solicitar acceso y preparar") {
                        Task { await prepare() }
                    }
                    .disabled(selected.isEmpty || working)
                    if working { ProgressView() }
                    if !message.isEmpty { Text(message).font(.callout) }
                    if document != nil {
                        Button("Guardar en Archivos") { saving = true }
                        Button("Descartar", role: .destructive) { clear() }
                    }
                } footer: {
                    Text("El JSON contiene información de salud sin cifrar. Usa En mi iPhone para mantener una copia local. No subas el archivo a un repositorio.")
                }
            }
            .disabled(working)
            .navigationTitle("Pulso · Salud")
            .onChange(of: selected) { _, _ in clear() }
            .onChange(of: days) { _, _ in clear() }
            .fileExporter(isPresented: $saving, document: document,
                          contentType: .json, defaultFilename: "pulso") { result in
                document = nil
                switch result {
                case .success: message = "Archivo guardado. Selecciónalo desde Pulso para revisar la importación."
                case .failure: message = "No se guardó la copia. Vuelve a prepararla."
                }
            }
        }
    }

    private func clear() {
        document = nil
        message = ""
    }

    @MainActor
    private func prepare() async {
        clear()
        working = true
        defer { working = false }
        do {
            let (file, count) = try await reader.prepare(selected, days: days)
            document = file
            message = "\(count) muestras antes de agrupar. Algunas categorías pueden carecer de datos o permiso."
        } catch ReadProblem.tooLarge {
            message = "Reduce el periodo o selecciona menos categorías. No se exportó una copia parcial."
        } catch ReadProblem.noResults {
            message = "No hay muestras visibles. Revisa las fechas y los permisos en Salud."
        } catch ReadProblem.unavailable {
            message = "Salud no está disponible en este dispositivo."
        } catch {
            message = "No se pudo completar la lectura. Revisa los permisos y vuelve a intentar."
        }
    }
}
