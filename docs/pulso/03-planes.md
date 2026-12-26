[Índice](README.md) · 03 / Plan semanal

# Comida, fuerza y tiempo disponible

La misma agenda contiene comidas, sesiones, descanso y revisiones. La persona puede usar cualquiera por separado. Abrir un plan jamás equivale a haber comido o entrenado.

## 1. Traducir una intención en un plan medible

Elegir **una prioridad** durante el ciclo y hasta dos condiciones que la acompañen. Por ejemplo, reducir grasa manteniendo fuerza y evitando cocinar entre semana. La revisión semanal muestra primero la prioridad y después las condiciones. Una fecha deseada sirve para comparar escenarios y nunca ordena acelerar el plan.

| Prioridad | Cómo se propone la semana | Qué se revisa |
|---|---|---|
| Reducir grasa | Déficit moderado solo con datos y elegibilidad confirmados, comidas que sacien, fuerza y descanso | Tendencia de peso y cintura, hambre, fatiga y desempeño |
| Mantener | Horarios y porciones estables, alternativa para días largos | Variación habitual, energía y calidad de registro |
| Recomposición | Cercanía al mantenimiento, progresión de fuerza, sin obligación de mover la báscula | Cintura y rendimiento comparables, sin inferir tejido ganado |
| Ganar músculo | Fuerza progresiva y opción de superávit moderado si procede | Series comparables, recuperación y tendencia de peso |
| Subir de peso | Aumentar gradualmente la densidad de las comidas o agregar una colación | Tolerancia y tendencia. Una pérdida involuntaria actual requiere revisión profesional |
| Rendimiento o bienestar | Elegir caminata, resistencia, fuerza o movilidad como indicador central | Constancia y capacidad. Calorías y peso se pueden ocultar |

### Datos y decisión energética

1. **Verificar el punto de partida.** Separar «creo que peso» de «me pesé». Pedir peso medido con fecha, estatura, edad, parámetros que requiere la ecuación elegida, rutina laboral, días de entrenamiento y posibles limitaciones. Sin datos suficientes se ofrece guía por comidas y registro libre. No sustituir peso por IMC teórico ni inventar un coeficiente fisiológico.
2. **Descartar usos inadecuados.** Los cálculos automáticos se limitan a adultos. Embarazo, lactancia, posparto, bajo peso o meta que lo implique, manejo nutricional de una enfermedad, síntomas relevantes o antecedentes de conducta alimentaria de riesgo abren un modo sin ajuste automático. Permitir ocultar cifras, suspender el seguimiento y consultar a un profesional. No deducir diagnósticos por lo escrito. Ver [NIDDK](https://www.niddk.nih.gov/bwp) y [NIMH](https://www.nimh.nih.gov/health/publications/eating-disorders).
3. **Estimar con incertidumbre.** Versionar la ecuación y exponer sus entradas. Considerar Mifflin–St Jeor como punto de partida para adultos elegibles, con validación nutricional previa. Separar gasto en reposo y gasto diario estimado. Crear escenarios de actividad baja y alta a partir de jornadas observadas. Si se usa un factor de actividad total, las calorías del reloj no se suman otra vez. Mostrar un rango con fecha de cálculo y datos faltantes.
4. **Comparar el objetivo manual.** Para un objetivo C y gasto estimado [L,H], mostrar el balance probable [C−H,C−L] kcal/día. Si cruza cero, la dirección es incierta. Calcular el extremo más restrictivo antes de aceptar. No proyectar una fecha exacta a partir de una razón fija entre calorías y kilos. Usar como contraste el [planificador del NIH](https://www.niddk.nih.gov/bwp). Los [CDC](https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html) describen una pérdida gradual de alrededor de 1–2 lb por semana como referencia poblacional, sin convertir el extremo superior en meta.
5. **Validar antes de generar.** Fuera de los límites revisados, mostrar «Ese objetivo necesita revisión» y ofrecer comparar un escenario moderado, guardar una pregunta o elegir un plan sin cifras. Sin política nutricional aprobada, el ajuste cuantitativo sigue desactivado. Registrar lo realmente consumido siempre es posible. Una cifra registrada no se vuelve una recomendación.
6. **Revisión por la persona.** Al cerrar la semana mostrar la diferencia entre plan y registro. Como regla de diseño, para proponer ajustes esperar dos semanas comparables, cada una con al menos cuatro días de peso medido y cinco diarios marcados completos, sin cambios importantes de dispositivo o enfermedad reciente. Si falta cobertura o hay señales de restricción problemática, pausar la propuesta. Presentar una sola modificación con razón y fecha de revisión. Nunca efectuar recortes por un solo pesaje.

**Contrato para desarrollo.** La política nutricional es un objeto versionado por población. Define elegibilidad, antigüedad máxima del peso medido, límites de déficit y superávit, energía y nutrientes permitidos, revisión y caducidad. El resultado de evaluar una solicitud es uno de `missing_data`, `review_required`, `eligible` o `no_feasible_plan`, con motivos y acciones. La interfaz y las funciones de generación, sustitución e importación consultan la misma política. Rechazar configuraciones ausentes, contradictorias o vencidas para cálculos personalizados.

## 2. Diseñar un menú que se pueda cocinar

**Preferencias por nivel.** Primero restricciones obligatorias como alérgenos, exclusiones alimentarias e ingredientes desconocidos que puedan infringirlas. Después equipo, refrigeración, presupuesto y minutos disponibles. Finalmente gustos, variedad y uso de sobras. Diferenciar «sin azúcares añadidos» de «azúcares totales» según la [FDA](https://www.fda.gov/food/nutrition-facts-label/added-sugars-nutrition-facts-label). Un ingrediente sin información no cuenta como cero. Un plato con un alérgeno dudoso no se propone como seguro. Advertir que las etiquetas y la contaminación cruzada requieren verificación.

**Catálogo trazable.** Migrar los platos existentes a recetas y porciones. Cada ingrediente guarda identificador de [USDA FoodData Central](https://fdc.nal.usda.gov/api-guide/), versión, gramos comestibles, base cruda o cocida y nutrientes por 100 g. Conservar la etiqueta del producto elegido cuando exista. Registrar energía, proteína, carbohidratos, grasas, fibra, azúcares añadidos, sodio y cobertura por nutriente. Descargar un catálogo versionado al compilar o a través de servidor. Mantener la clave fuera del navegador.

**Cálculo reproducible.** Aporte por ingrediente = gramos × valor por 100 g ÷ 100. Sumar sin redondear. Dividir la receta por peso final real o porciones confirmadas. Ejemplo aritmético ficticio, una olla rinde 1,200 g y contiene 1,800 kcal. Una ración de 300 g representa un cuarto del total, 450 kcal. Si requiere 600 g crudos y hay 200 g crudos en despensa, la lista pide 400 g crudos. No restar gramos cocidos a esa compra sin rendimiento conocido.

**Generador semanal.**

1. Crear ventanas de comida por día según sueño y descansos. Permitir dos horarios distintos el mismo día y días con horarios desplazados.
2. Filtrar recetas inviables. Para una prioridad de pollo, rotar preparaciones y acompañamientos como frijoles, arroz, tortillas, verduras, fruta y fuentes de grasa. «Prefiero pollo» no implica una dieta de un solo alimento.
3. Enumerar porciones reales en gramos, piezas o cuartos de ración. Buscar combinaciones con restricciones nutricionales válidas. Fijar semilla, catálogo y versión para reproducir el resultado.
4. Ordenar combinaciones válidas por costo, desperdicio, tiempo y repetición. Mostrar el presupuesto como desconocido si faltan precios. Si no hay solución, identificar la restricción y permitir cambiar una preferencia flexible. Nunca levantar una alergia automáticamente.
5. Mostrar metas y resultados por separado, con sus diferencias. Bloquear la etiqueta «cumple» si una meta obligatoria es imposible de verificar. Permitir fijar platos y regenerar los demás. Cambiar únicamente la porción o día elegido, salvo confirmación explícita del lote completo.
6. Crear una lista por ingrediente y unidad compatible, descontar existencias y redondear a empaques al final. Conservar por separado «necesitas» y «comprarás». Una sustitución modifica compras futuras y conserva el registro histórico.

**Registro rápido.** «Comí esto» confirma una porción editable. «Comí otra cosa» permite buscar, repetir una comida, dictar o escanear una etiqueta en una etapa posterior. Mostrar cantidades pendientes de confirmar. Un segundo toque no duplica la entrada. «Deshacer» revierte la operación. Al compartir una olla entre adultos, cada uno registra su propia ración sin abrir el perfil del otro.

## 3. Entrenamiento adaptable

- **Calendario.** Definir de uno a varios espacios reales, equipo por lugar, experiencia, zonas a evitar y tiempo incluyendo descansos. Reutilizar el generador semanal, plantillas y favoritos. Mostrar trabajo por patrón, recuperación y tiempo estimado.
- **Versión completa y breve.** Conservar calentamiento y movimientos prioritarios. Quitar accesorios antes de comprimir descansos. Si no cabe una sesión razonable, ofrecer moverla o descansar. La carga del trabajo físico se registra como contexto, nunca como series inventadas.
- **Sesión.** Mostrar técnica, variante y última ejecución comparable. Registrar carga por lado o total, unidad, repeticiones, series y repeticiones en reserva opcionales. Separar calentamiento de trabajo. Recuperar el descanso y la posición tras una llamada. Evitar comparar máquinas, variantes o amplitudes incompatibles.
- **Progresión.** Al alcanzar el extremo superior del rango previsto en todas las series comparables en dos sesiones, con técnica y esfuerzo aceptables confirmados, ofrecer el incremento disponible más pequeño o repetir. Ante dolor detener ese movimiento. Si hay fatiga, ofrecer menos volumen o descanso. No prescribir rehabilitación.
- **Sustituciones.** Comprobar patrón, equipo completo, restricciones y tiempo en cada cambio. Si nada es compatible, omitir o reprogramar. Un récord estimado se identifica como tal. Un estancamiento invita a revisar comparabilidad, sueño y carga antes de aumentar exigencia.
- **Final.** Resumir únicamente lo realizado. Los días de recuperación planificados cuentan como cumplimiento. Desactivar rachas punitivas, mensajes de culpa y cualquier propuesta de «quemar» una comida.

## 4. Pruebas mínimas antes de habilitar planes

| Caso | Resultado esperado |
|---|---|
| Solo hay peso estimado y un objetivo manual muy bajo | Solicitar medición. No generar un menú restrictivo personalizado |
| La proteína y las grasas mínimas exceden el presupuesto de energía | Declarar el plan inviable. Nunca ocultar el conflicto poniendo otros nutrientes a cero |
| Se regenera un almuerzo sin lácteos | Todas las alternativas respetan la exclusión. El resto del día se recalcula |
| Hay 3 porciones preparadas, se registra media y se deshace | Inventario 3 → 2.5 → 3. Diario sin duplicados |
| Una persona alterna kg y lb | Comparación con valor canónico sin redondear y unidad original visible |
| El turno termina tarde o se pierde una sesión | Comparar, mover o descartar. El día siguiente conserva su carga original |
| Se registra hambre persistente y peor rendimiento en una fase de pérdida | Suspender la propuesta de mayor déficit y ofrecer revisar el plan |

[Siguiente · Informes y conexiones](04-informe.md)
