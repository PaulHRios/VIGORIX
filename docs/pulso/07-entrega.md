[Índice](README.md) · 07 / Ejecución

# Del prototipo al primer seguimiento real

La primera entrega útil es una semana completa de presión que se pueda guardar, corregir, revisar y llevar a consulta incluso sin conexión. La segunda adapta la comida y el entrenamiento a esa misma semana. Así se puede probar la confianza en los datos antes de delegar su explicación a un modelo.

## Secuencia de construcción

Cada fila es un conjunto de cambios revisables. El orden importa más que el calendario. Las estimaciones son jornadas netas orientativas para una persona que conoce React. Se recalibran tras la primera fase. Excluyen revisiones externas, investigación clínica, validación prolongada, infraestructura de terceros y tiempos de publicación.

| Fase | Alcance | Condición para avanzar | Esfuerzo |
|---|---|---|---|
| 0 · Descubrimiento | Auditoría, historias, diseño y maqueta ficticia | Recorridos documentados, alcance de seguridad y diferencias con la app actual | Esta propuesta |
| 1 · Base segura | Entorno, pruebas, contratos, adaptador local, consentimiento, respaldo y migración en seco | Recuperar un perfil de prueba en otro dispositivo con conteos exactos | 5–8 días |
| 2 · Primer ciclo | Hoy, registro rápido, campaña de presión, corrección y resumen local | Completar y restaurar una semana sin red. Obtener los promedios esperados | 6–9 días |
| 3 · Entrega al usuario | Informe seleccionable, copiar, TXT, PDF y ayuda educativa revisada | Compartir únicamente los campos elegidos. Revisión en iPhone y accesibilidad | 4–6 días |
| 4 · Entreno y turnos | Envolver generador actual, sesión persistente, equipos, intervalos, modo breve y calendario | Cambiar turno, pausar sesión y retomarla sin perder series ni mezclar unidades | 5–8 días |
| 5 · Comida | Catálogo inicial de recetas verificadas, diario, porciones, compras y objetivos elegibles | Toda sustitución conserva restricciones. Metas sin validar permanecen desactivadas | 9–15 días |
| 6 · Salud longitudinal | Sueño, pulso, peso, cintura, fuerza, capacidad aeróbica, laboratorios y tendencias | Mostrar cobertura y procedencia para cada cifra. Las unidades incompatibles no se mezclan | 6–10 días |
| 7 · Importación | Atajo de iPhone y lectura XML por lotes | Repetir el mismo archivo sin duplicar y deshacer solo el lote correcto | 5–9 días |
| 8 · Opcionales | Evaluar por separado API de IA, HealthKit nativo y nube cifrada multidispositivo | Decisión específica de costo, proveedor, permisos, revisión y operación para cada módulo | Estimar después de una prueba técnica |

**Presupuesto de desarrollo.** Fases 1–3, de 15 a 23 jornadas de construcción. Fases 1–7, de 40 a 65. La primera versión funciona sin pagos por inferencia. Un dominio propio, alojamiento privado, revisiones de seguridad y nutrición, cuenta de distribución para iOS o consumo de API se presupuestan aparte. El mayor riesgo de plazo es verificar el catálogo y las reglas para metas individuales. El diario por porciones puede salir primero.

## Primeros cambios de código, en orden

1. **Base reproducible.** Instalar con el archivo de bloqueo. Ejecutar compilación con prefijo de Pages y pruebas de enlaces antiguos. Corregir las rutas de scripts de ejercicios sin regenerar datos remotos en cada prueba. Añadir pruebas unitarias y una prueba de interfaz con datos ficticios.
2. **Dominio.** Introducir esquemas de entrada, normalización, reloj simulado y repositorio en memoria. Probar unidad desconocida, orden temporal, repetición legítima, edición e invalidación de resúmenes.
3. **Persistencia.** Crear almacén por perfil en origen aislado, transacciones, bloqueo y respaldo recuperable. Importación v1 con vista previa y reversión. Congelar símbolos de unidades originales y etiquetas históricas.
4. **Interfaz básica.** Trasladar colores, tipografía y controles de la maqueta a componentes reutilizables. Mantener rutas anteriores. Añadir Hoy, Salud, Plan, Informe y la hoja de registro.
5. **Presión.** Implementar dos sesiones diarias con dos lecturas, temporizadores persistentes y ficha de ayuda accesible. Validar el resumen contra un segundo cálculo independiente y contra semanas incompletas.
6. **Informe.** Crear un corte inmutable, filtrar antes de sumar y generar las vistas de texto y consulta. Probar cancelación, falta de permiso del portapapeles y visor PDF del iPhone.
7. **Prueba longitudinal.** Usar datos de prueba durante siete días reales. Interrumpir la sesión, cerrar el navegador, viajar de zona, hacer una corrección tardía y recuperar una copia en otro equipo antes de usar datos personales.

## Casos que deben bloquear una entrega

| ID | Acción de prueba | Resultado verificable |
|---|---|---|
| A01 | Importar dos veces una copia con 500 series, 500 pesos y 1,500 consumos | Mismos conteos. Perfil y diario recuperados. Cero duplicados nuevos |
| A02 | Dejar sin espacio el dispositivo al guardar y reintentar | Error visible, borrador intacto y una única escritura final |
| A03 | Corregir la misma lectura desde dos equipos sin conexión | Ambas revisiones conservadas y promedio pendiente de resolución |
| A04 | Introducir 100 lb y luego 45.359237 kg en el mismo movimiento | Carga equivalente. Sin récord artificial por cambiar unidad |
| A05 | Dejar solo la primera lectura nocturna del día 7 | 27/28 lecturas y 13/14 sesiones completas. Al volver, continuar desde la segunda |
| A06 | Cargar el ejemplo del capítulo 04 y añadir 119/75 y 117/73 | La media cambia de 117.5/73.5 a 117.6/73.6 mmHg con 28 lecturas |
| A07 | Importar una lectura antigua y perder la conexión | Hora original visible. Sin aviso de emergencia actual. La ayuda sigue disponible |
| A08 | Cambiar turno de noche durante cambio de horario | La jornada es estable y la observación mantiene hora y desfase originales |
| A09 | Solicitar plan personalizado sin peso medido o con política ausente | Ninguna prescripción. Registro de comidas disponible |
| A10 | Cambiar un plato con alérgeno excluido y catálogo insuficiente | Explicar por qué no hay alternativa sin relajar la restricción |
| A11 | Interrumpir una rutina y reanudar durante el descanso | Misma serie, mismo vencimiento y ningún registro repetido |
| A12 | Desactivar una sección del informe y buscar valores derivados de ella | Ausentes en texto, anexo, preguntas, archivo, metadatos y eventual solicitud a IA |
| A13 | Hacer doble toque al analizar o recibir cifras inventadas | Una operación facturable como máximo. Resumen local si falla la validación |
| A14 | Cambiar de cuenta, revocar el permiso o borrar datos | Ninguna lectura cruzada ni envío pendiente tras revocación. Verificar propagación |
| A15 | Usar lector de pantalla, texto ampliado y movimiento reducido | Registro completo y lectura del informe sin depender de color, arrastre o animación |

## Ensayo con personas

Probar con cinco adultos voluntarios y escenarios ficticios, con y sin experiencia de gimnasio. Pedir que terminen una sesión incompleta, encuentren la fuente de una cifra, muevan una comida y preparen un informe sin pulso. Observar en qué paso dudan. No grabar información personal. Metas iniciales de diseño, al menos cuatro de cinco completan cada tarea sin ayuda, cinco de cinco identifican qué se compartirá y ninguno interpreta la pantalla de cobertura como certificado de salud. Cualquier confusión de seguridad obliga a revisar el flujo.

## Publicación y reversión

- Mantener el material público exclusivamente sintético. La maqueta autónoma se conserva en [public/pulso/index.html](../../public/pulso/index.html). Para revisarla desde el repositorio, abrir el archivo local en un navegador o servir la carpeta public. La demostración no requiere instalar paquetes.
- Una copia en la subruta de Pages se puede perder al regenerar la rama de despliegue si la fuente aún no está integrada en main. Preservar el directorio public/pulso al integrar. No reemplazar la página inicial de entrenamiento con la maqueta.
- Crear un entorno de pruebas aislado antes de la migración real. Exigir inventario de datos y proveedores, modelo de amenazas, evaluación de privacidad y respuesta a incidentes. Revisar el [recurso de la FTC para apps móviles de salud](https://www.ftc.gov/business-guidance/resources/mobile-health-apps-interactive-tool), la [guía de bienestar de la FDA](https://www.fda.gov/media/90652/download) y las [políticas de uso de OpenAI](https://openai.com/policies/usage-policies/) antes de habilitar funciones pertinentes. El alcance depende del uso y del flujo de datos.
- Separar por configuración los cálculos nutricionales, sincronización y análisis remoto. Desactivarlos si hay error de política, caída del proveedor o problema de seguridad. Mantener lectura local, exportación y ayuda. Nunca degradar silenciosamente el consentimiento.
- Versionar el esquema y conservar copia verificada antes de migrar. Ante fallo, volver al binario compatible o al último almacén confirmado, conservando en cuarentena los cambios pendientes. No restaurar encima de un historial más reciente sin conciliación.

[Volver al índice](README.md)
