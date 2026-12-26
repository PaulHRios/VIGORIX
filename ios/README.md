# Pulso · Lector opcional para iPhone

[PulsoHealth.swift](PulsoHealth.swift) es código fuente para una aplicación SwiftUI de lectura selectiva. **No se compiló ni probó en un iPhone.** Puedes importar datos desde [la exportación de Salud o un Atajo](../docs/pulso/Apple-Salud.md) sin instalar este cliente.

## Preparar el proyecto

1. En Xcode sobre macOS crea un proyecto **iOS → App**, interfaz SwiftUI y lenguaje Swift. Selecciona iOS 17 o posterior como versión mínima y el modo de lenguaje Swift 5. Usa un identificador de paquete propio y un equipo con capacidad para firmar aplicaciones con HealthKit.
2. Sustituye los archivos Swift iniciales de la aplicación por `PulsoHealth.swift`. Marca la pertenencia al destino de la app y comprueba que quede una sola declaración `@main`.
3. En el destino abre **Signing & Capabilities → + Capability → HealthKit**. No selecciones historias clínicas ni actualizaciones en segundo plano.
4. En **Info** agrega **Privacy – Health Share Usage Description** (`NSHealthShareUsageDescription`). Texto sugerido para la solicitud de lectura, «Pulso lee solo las mediciones que eliges para preparar un archivo que tú puedes guardar e importar en tu registro de salud».
5. Elige tu iPhone como destino, completa la firma en Xcode y compila. Revisa los avisos del SDK antes de instalar. Configura los permisos de Salud en el dispositivo.

Consulta [configuración de HealthKit](https://developer.apple.com/documentation/healthkit/setting-up-healthkit) y [autorización de lectura de Apple](https://developer.apple.com/documentation/healthkit/authorizing-access-to-health-data).

## Uso y validación

- Selecciona una categoría y un día. Toca **Solicitar acceso y preparar**. Una categoría vacía puede indicar ausencia de mediciones o que la app no tiene permiso para leerlas.
- Comprueba la cantidad de muestras. Toca **Guardar en Archivos** y elige **En mi iPhone**. El JSON se guarda sin cifrado propio. Las carpetas sincronizadas pueden copiarlo a otros dispositivos.
- En Pulso abre **Importar → Apple Health** y selecciona el archivo, tipos y fechas. Verifica los conteos y confirma. Contrasta una muestra con Salud y revisa las unidades. Vuelve a leer el mismo archivo para verificar que no se duplique. Prueba también negar una categoría, cancelar la exportación y cambiar de intervalo.
- Para comprobar el contexto de pulso, marca sueño y pulso en las dos aplicaciones. El lector añade un día previo al consultar sueño para reconstruir la primera noche. Puede incluir muestras de ese día en el archivo. El importador filtra el periodo y agrega las fases.
- Borra las copias que ya no necesites. Revoca el acceso en Salud cuando quieras.

## Límites del intercambio

El cliente consulta de 1 a 30 días y limita la preparación a 35,000 muestras y 8 MiB por archivo. Si se excede un límite, acorta el periodo. Los datos se guardan al elegir el destino. El código no programa tareas, no escribe en HealthKit y no incluye servicios de red.

El JSON utiliza `records`, fechas ISO con desplazamiento, unidades normalizadas y etiquetas de origen por archivo. Usa la zona de la muestra cuando está indicada y reconoce su identificador. En otro caso usa la zona actual del teléfono. Comprueba la fecha local si hubo viajes. Los dos componentes de presión se exportan como `sys` y `dia` y el lector web exige coincidencia de instante y origen. La app no agrega notas, nombres del dispositivo ni identificadores de paciente al JSON.
