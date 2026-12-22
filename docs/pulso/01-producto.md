[Índice](README.md) · 01 / Producto y activos

# Un solo día, cuatro preguntas

Al abrir VIGORIX Pulso entre dos turnos, una persona tiene 18 minutos libres y no sabe si alcanzará a comer o entrenar. La app recupera la comida que preparó ayer, propone acortar la sesión de hoy y deja la revisión semanal para cuando tenga tiempo. La decisión sigue siendo de la persona.

| Pregunta | Respuesta en la primera pantalla | Al abrir el detalle |
|---|---|---|
| ¿Qué toca ahora? | Una tarea que cabe en la ventana actual | Hora, motivo, alternativas, omitir o mover |
| ¿Cómo voy? | Hasta tres señales elegidas | Tendencia, referencia, cobertura, fuente y última actualización |
| ¿Qué puedo ajustar? | Un cambio reversible | Qué se conserva y qué se mueve en la semana |
| ¿Qué vale la pena consultar? | Un dato por comprobar o una pregunta preparada | Informe con método, contexto, incertidumbre y registros seleccionados |

**Promesa de uso.** Registrar algo habitual con una mano. Entender una semana sin abrir seis gráficas. Recuperar un año de información junto con las unidades originales. El éxito se mide por decisiones útiles y registros correctos. Nunca por bajar más rápido, entrenar con dolor o abrir la app más veces.

## Qué encontramos en el código

Auditoría de lectura de [VIGORIX, 8 de mayo de 2026 UTC](https://github.com/PaulHRios/VIGORIX/tree/10c3be0d452042f1cbe14a9760ffa3ffb8258c24). El paquete se identifica como 0.2.0. El README y el título HTML aún dicen GymAI y describen una versión anterior. Las rutas y los servicios dan una imagen más completa. Esto describe código disponible, sin certificar acceso a proveedores externos ni su rendimiento.

| Base | Lo aprovechable | Trabajo previo |
|---|---|---|
| [Enrutamiento](../../src/App.jsx) y [barra](../../src/components/Layout.jsx) | React, Vite, HashRouter, seis pestañas y sesión a pantalla completa | Conservar enlaces antiguos. Sustituir la entrada al constructor por Hoy. Unificar títulos, metadatos y ambos idiomas |
| [Perfil](../../src/services/userProfile.js) | Edad, estatura, unidades, equipo, metas, limitaciones y fórmulas | Convertirlo en preguntas progresivas. El nivel de entrenamiento ahora selecciona el factor de actividad. Separar jornada y ejercicio. Reemplazar «peso ideal» por objetivo elegido |
| [Constructor](../../src/utils/workoutGenerator.js) y [rutinas](../../src/data/expertRoutines.js) | Plan diario y semanal, divisiones por días, reemplazo, cardio y 69 identificadores en el archivo de rutinas | Verificar cada variante, autoría, contraindicaciones, duración y dificultad. Revisar filtros en cada sustitución |
| [Agregador](../../src/services/exerciseAggregator.js) y [respaldo](../../src/data/exercises.js) | Combinación de fuentes, caché y 12 ejercicios de respaldo | Los enlaces de imágenes del respaldo son remotos. Empaquetar instrucciones esenciales y material con licencia comprobada antes de prometer uso sin señal |
| [Sesión](../../src/pages/SessionPage.jsx) y [fuerza](../../src/utils/strength.js) | Series, descanso, calentamiento, carga sugerida, 1RM estimado, estancamiento y vuelta a la calma | Recuperar borrador tras interrupción. Normalizar kg y lb antes de comparar. El cálculo actual de mejor serie usa el peso crudo |
| [Menús](../../src/utils/dietGenerator.js) y [catálogo](../../src/data/foods.js) | 45 platos por porción, siete días, preparación por lote, cambio de plato y ajuste de calorías | Elegir al azar y escalar porciones no garantiza los totales. La sustitución individual omite el filtro dietario. Aplicar restricciones al crear, cambiar e importar |
| [Diario](../../src/services/dailyDietLog.js) y [compras](../../src/utils/shoppingList.js) | Registro de consumo y lista semanal | La lista suma platos. Desglosar ingredientes y descontar despensa. Separar planeado, preparado y comido |
| [Progreso](../../src/pages/ProgressPage.jsx) y [datos](../../src/services/storageService.js) | Peso, historial, logros, JSON, Supabase opcional | La restauración v1 omite perfil y diario. Los topes locales descartan historial antiguo. Diseñar migración con conteos antes de cambiar de origen |
| [PDF](../../src/utils/pdfExport.js) y [enlaces](../../src/utils/shareCodec.js) | Exportador de rutinas e intercambio por enlace | Conservar solo campos de una plantilla pública aprobados explícitamente. Nunca codificar informes o perfiles en URL o QR. Base64 es reversible |
| [Despliegue](../../.github/workflows/deploy.yml) | Publicación automática de dist en GitHub Pages al cambiar main | Mantener la maqueta independiente. Probar rutas con prefijo /VIGORIX/. Corregir scripts que apuntan a scripts/ mientras los archivos viven en src/scripts/ y revisan la raíz relativa |

**Segundo proyecto.** [SinGym, 25 de agosto de 2025 UTC](https://github.com/PaulHRios/SinGym/tree/6f51b7c129a5d2905de8cb7a1a327eacf83d65ac) contiene 179 variantes en 10 grupos. Interesan los patrones de movimiento, la lateralidad, los entornos y la comprobación de todos los equipos requeridos. Una variante existente podría coincidir con varias entradas del catálogo. Conservar equivalencias revisadas, procedencia y favoritos como plantillas. No sumar catálogos a ciegas.

## Primera experiencia

1. **Comenzar en privado.** Elegir español o inglés y unidades. Se puede explorar una semana ficticia aislada o comenzar un perfil vacío. Explicar dónde queda la información y qué se pierde al borrar el almacenamiento.
2. **Elegir una primera tarea.** «Medir presión», «Organizar comidas», «Entrenar» o «Ver tendencias». Permitir las cuatro. Pedir equipo de gimnasio solo al entrenar. Pedir edad y campos necesarios antes de sugerir objetivos individuales.
3. **Configurar el ritmo del día.** Elegir ventanas habituales de sueño, turnos, días libres y pausas. En un turno que cruza medianoche, guardar hora civil y jornada de uso por separado. Las mediciones conservan su fecha original.
4. **Conectar solo lo útil.** Ofrecer registro manual desde el primer día. Al importar, mostrar métricas, intervalo, duplicados, fuentes omitidas y tamaño estimado. Se puede omitir indefinidamente.
5. **Llegar a una acción.** Si elige presión, ve cómo comenzar la primera pareja de lecturas. Si elige alimentación, puede registrar un plato sin abrir el cálculo energético. Si elige entrenar, ve una propuesta con su tiempo y equipo.
6. **Recordatorios con permiso.** Pedirlo después de elegir un horario concreto. Vista previa genérica en la pantalla bloqueada. Suspender, posponer o terminar un seguimiento desde el mismo aviso. Si no hay notificaciones, mostrar la próxima tarea al abrir.

## Cómo decide Hoy

Cada candidato aporta módulo, ventana, relevancia, motivo visible, duración, estado y acción reversible. El selector local descarta lo completado, oculto, caducado y pospuesto. Prioriza una sesión interrumpida, luego una medición con ventana activa, después un compromiso dentro del tiempo disponible y por último una revisión pendiente. Los accesos a ayuda y seguridad son independientes de esta cola. Nunca esperar al resumen semanal ante síntomas de alarma.

En un empate gana la prioridad elegida por la persona y luego la ventana que termina antes. Mostrar una sola tarjeta principal y dos próximas. «¿Por qué ahora?» explica la decisión. Cuando nada vence, mostrar «Todo listo por ahora» y la siguiente ventana. Evitar rellenar el espacio con metas nuevas.

| Si ocurre esto | Propuesta visible | Límite |
|---|---|---|
| El turno se alargó | «Tienes 15 min. Conserva dos movimientos o pásalos al viernes» | Mostrar todo lo que se quita. No duplicar volumen mañana |
| Hay comida preparada pero falta microondas | Cambiar a una opción fría de la despensa | Revisar restricciones y disponibilidad de refrigeración |
| Cambia el reloj o la báscula | Marcar el corte de serie y comparar por dispositivo | No atribuir al cuerpo una diferencia técnica |
| La medición baja de pulso coincide con sueño documentado | Mostrar hora, intervalo y fuente juntos | Si falta sueño, mostrar «Sin contexto». Sin conclusión médica |
| Falta un día del diario | «Hay 6 días registrados. ¿Quieres revisar el domingo?» | Nunca imputar cero ni reducir la comida del lunes |
| Cintura y fuerza cambian con peso estable | Mostrar las tres curvas sincronizadas | Evitar afirmar ganancia muscular o pérdida de grasa sin evidencia |

## Funciones que justifican unir los módulos

- **Modo turno.** Guardar dos versiones de una jornada. Al tocar «Se alargó», presentar una comparación con la nueva hora de comida, la ventana disponible y la sesión que podría moverse. Aplicar una sola modificación o todas. Deshacer restaura la agenda previa sin borrar registros reales.
- **Antes y después.** Marcar voluntariamente un cambio de horario, entrenamiento o rutina de sueño. Comparar días equivalentes antes y después con el mismo dispositivo, tamaño de muestra y huecos visibles. Avisar de otros cambios simultáneos. Una coincidencia no prueba causalidad.
- **Una pregunta por semana.** «¿Duermo distinto cuando salgo tarde?» Elegir una sola variable observada y una medida. Dos semanas por periodo como punto de partida de diseño. Sin mediciones comparables, conservar la pregunta abierta. No experimentar con medicamentos, privación de sueño o restricciones alimentarias.
- **Línea de tiempo de diez años.** Meses y años conservan medianas, cobertura y acceso a los valores originales. Marcas para cambios de equipo, lesiones o temporadas. Revisión trimestral opcional de lo que sigue siendo útil. Archivar módulos sin borrar registros.
- **Modo discreto.** Ocultar cifras de peso, comida o resultados hasta abrir el detalle. Disponible también para gráficas, notificaciones, vista al cambiar de app cuando la plataforma lo permita e informes. No confundirlo con cifrado.
- **Preparar consulta.** Seleccionar una pregunta y generar un resumen breve con anexo verificable en español o inglés. Todo tiene fuente y fecha. La persona decide si sale del dispositivo.

## Límites de la primera entrega

Salud para adultos, español de México e inglés de EE. UU. La primera versión de registro evita diagnósticos, decisiones sobre medicamentos, vigilancia continua y promesas de atención de emergencia. La cuenta, la IA de pago y un reloj son opcionales. Quedan fuera al inicio los incentivos por peso perdido, clasificación social, puntuación global de salud, recomendaciones automáticas de suplementos y cálculos para menores o etapas perinatales.

[Siguiente · Salud y mediciones](02-salud.md)
