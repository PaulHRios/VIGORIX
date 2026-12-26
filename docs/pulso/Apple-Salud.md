[Índice](README.md)

# Importar desde Salud de Apple

Pulso lee una copia que eliges en Archivos. Si mañana se registra una medición nueva, vuelve a importar el periodo correspondiente. La web no tiene acceso continuo a Salud. Para probar primero con datos ficticios, usa el ejemplo JSON de esta página.

## Desde el iPhone

1. Abre **Salud**. Toca tu foto o iniciales y selecciona **Exportar todos los datos**. Si aparece una confirmación, acepta la exportación. [Instrucciones de Apple](https://support.apple.com/es-mx/guide/iphone/iph5ede58c3d/ios).
2. Elige **Guardar en Archivos**. Selecciona **En mi iPhone** para evitar guardar una copia en una carpeta sincronizada. El ZIP puede incluir mucho más que las mediciones que usarás en Pulso.
3. En Pulso abre **Importar → Apple Health**. Comienza con siete días y pocas métricas. Para distinguir el pulso durante el sueño, selecciona **sueño y pulso** juntos.
4. Elige el ZIP original. Si el navegador no puede descomprimirlo, toca el ZIP en Archivos para expandirlo y elige el archivo principal `export.xml`, `exportación.xml` o `exportar.xml`. Evita el archivo complementario `export_cda.xml`.
5. Toca **Procesar en el dispositivo**. Revisa las fechas, cantidades y coincidencias antes de tocar **Guardar selección**. Compara una lectura puntual y su unidad contra Salud después de guardar. Elimina las copias sin cifrar que ya no necesites, incluso las que queden en Eliminados recientemente.

## Un atajo para enviar solo lo necesario

En **Atajos** crea un flujo que busque muestras en Salud, filtre el tipo y las fechas, convierta cada muestra a la unidad indicada y agregue un diccionario por muestra a una lista. Guarda la lista bajo la clave `records` como JSON UTF-8 mediante **Guardar archivo**. Inspecciona la vista previa para comprobar que el archivo contiene números y fechas, sin descripciones de objetos ni unidades pegadas al valor.

Ejemplo mínimo ficticio. Guárdalo como `pulso.json`, selecciona peso y un intervalo que incluya el 8 de marzo de 2026.

```json
{"records":[{"type":"weight","value":72.4,"unit":"kg","start":"2026-03-08T07:15:00-06:00"}]}
```

También se admite un arreglo de registros como raíz. Usa fechas ISO 8601 con desplazamiento local, por ejemplo con el formato personalizado `yyyy-MM-dd'T'HH:mm:ssXXX`. Para una medición puntual también se admite `"date":"2026-03-08","time":"07:15"` con la zona del navegador. Incluye siempre el desplazamiento durante viajes o cambios de horario. La zona escrita en `start` determina el día, aunque el instante UTC caiga en otra fecha.

| `type` | Valor y unidad | Observaciones |
| --- | --- | --- |
| `weight` | `value` numérico en `kg` o `lb` | Se guarda en kg. |
| `waist` | `cm` o `in` | Se guarda en cm. |
| `rest` | `bpm` | Pulso en reposo calculado por la fuente. |
| `hr` | `bpm` | Muestra puntual. El campo opcional `context` acepta `asleep` o `awake` cuando se conoce. |
| `vo2` | `mL/kg/min` | Estimación de capacidad aeróbica. |
| `bp` | `value` sistólica y `dia` diastólica en `mmHg` | Ambas cifras en el mismo registro. |
| `sleep` | `value` igual a `asleep` o `awake` | Requiere `start` y `end` con zona. |
| `steps` y `energy` | `count` y `kcal` respectivamente | Cada muestra representa un incremento. Envía intervalos o un único total diario por tipo. |

Para datos de dos dispositivos, distingue las fuentes con etiquetas temporales como `"source":"A"` y `"source":"B"`. No agregues nombres, identificadores del dispositivo, rutas, síntomas ni notas al archivo.

[Cliente opcional para iOS](../../ios/README.md) contiene el código SwiftUI de una alternativa de lectura selectiva que requiere Xcode y firma propia.

## Cómo interpretar las diferencias

- **Pasos y energía activa.** Se usa una fuente por métrica y día de inicio. Gana la que cubre más tiempo sin duplicación, con desempate por número de muestras. Se descartan intervalos solapados de esa fuente. Si un intervalo cruza medianoche, queda en el día de inicio. Este criterio local puede arrojar totales diferentes a Salud.
- **Sueño.** Se unen intervalos superpuestos y se descuentan periodos explícitos de vigilia. Hasta 90 minutos de separación agrupan fragmentos en un episodio, sin sumar los huecos. Se asigna al día local de finalización y los episodios que terminan el mismo día se consolidan. El tiempo en cama por sí solo se omite. [Categorías de Apple](https://developer.apple.com/documentation/healthkit/hkcategoryvaluesleepanalysis).
- **Pulso.** Se conserva cada mínimo diario por contexto con su hora. La falta de sueño registrado deja el contexto desconocido. Solo una muestra explícita de vigilia o una etiqueta de origen justifica marcar «despierto». Los mínimos no sustituyen la serie completa.
- **Presión.** En los datos de Salud se emparejan las dos cifras de igual fuente e instante. Las parejas incompletas o ambiguas se omiten. Las mediciones invertidas se marcan para revisión.
- **Reimportación.** La clave estable de una lectura usa tipo e instante. Para los agregados usa tipo y día, además del contexto para pulso. Cuando se detecta un conflicto se conserva la lectura anterior. Revisa la medición en Pulso antes de corregirla.

## Límites y privacidad

Se lee el archivo localmente. El lector no utiliza servicios de terceros y conserva solo campos normalizados. El ZIP y el JSON originales quedan fuera del cifrado del espacio de Pulso. Revisa también el destino de los informes que decidas compartir.

| Entrada | Límite de esta versión |
| --- | --- |
| ZIP clásico | 1 GiB, directorio de 8 MiB, una entrada principal sin contraseña, almacenada o Deflate. ZIP64 no compatible. |
| XML en texto o dentro del ZIP | 512 MiB, UTF-8. Se procesa por partes. Admite la declaración estándar de Salud y rechaza entidades externas. |
| JSON | 8 MiB. |
| Selección | 800,000 muestras consideradas y 20,000 mediciones finales por operación. |

Para un exceso de muestras, acorta el periodo. Si el archivo en sí excede el tamaño máximo, genera un JSON más pequeño. Si falla la lectura del ZIP, intenta con el XML principal extraído. Nunca subas una exportación real a GitHub ni la pegues en un reporte de error.
