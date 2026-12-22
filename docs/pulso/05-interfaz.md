[Índice](README.md) · 05 / Diseño de interacción

# Lo esencial arriba, el detalle a un toque

**VIGORIX** conserva la identidad del proyecto. **Pulso** es el nombre corto en la pantalla de inicio. El símbolo es una V abierta formada por dos trazos inclinados. La interfaz combina fondo marfil, tinta verde oscura y acentos lima. La vista principal privilegia un número útil y la siguiente acción. No usa un corazón parpadeante, medallas ni un porcentaje de salud sin interpretación.

[Fuente de la maqueta navegable](../../public/pulso/index.html) · Los controles de demostración usan escenarios fijos. Las especificaciones siguientes incluyen estados que se construirán por etapas.

## 1. Jerarquía y navegación

| Área | Primer nivel | Detalle | Rutas que se conservan |
|---|---|---|---|
| Hoy | Jornada, tarea, señales y próximos compromisos | Reordenar, aplazar, acortar, deshacer | Inicio nuevo en #/today |
| Salud | Series elegidas, seguimientos y línea de tiempo | Indicador, periodo, gráfica, tabla, fuente, corrección, ayuda | #/progress sigue abriendo el historial |
| + | Hoja de registro con dos favoritos primero | Presión, peso, comida, sesión, sueño, cintura, laboratorio o nota | Los enlaces profundos solo llevan a una pantalla sin valores privados |
| Plan | Comidas y entrenamiento de la jornada | Semana, generador, despensa, recetas, rutina, sesión y favoritos | #/diet, #/builder, #/experts, #/saved y #/session |
| Informe | Motivo, periodo y secciones | Vista previa, tabla, preguntas, copiar, compartir o PDF | #/report |
| Perfil desde la cabecera | Unidades, idioma, horarios, permisos, bloqueo | Importar, respaldo, restaurar, borrar, referencias y accesibilidad | #/account y #/onboarding |

El botón central abre una hoja y regresa al mismo contexto. Atrás cierra primero un diálogo, luego el detalle y por último la sección. Cada pestaña recuerda su desplazamiento y filtro. Una sesión activa se puede minimizar en una franja sobre la barra. El importador antiguo de rutinas #/import valida el formato y solicita confirmación. No procesa expedientes de salud.

## 2. Sistema visual

| Elemento | Decisión |
|---|---|
| Superficies | Lienzo #F4F5EF, tarjetas #FFFFFF, protagonista #103D36, texto #102E29, secundario #506761. Lima #D0FB79 sobre tinta oscura. Ámbar oscuro con texto «Revisar». Reservar el rojo para ayuda o errores reales |
| Tema nocturno previsto | Lienzo #0C1D1A, panel #17332D, texto #F4F5EF, acento lima. Ajuste del sistema o manual. Revisar contraste de cada combinación |
| Tipografía | Sistema nativo con números tabulares. Titular 32/36 px, dato central 48/52, subtítulo 20/25, texto y campos 16/23, metadatos 13/18. Mantener unidad junto al número |
| Geometría | Ritmo de 4 px, márgenes de 20, separación de 12 a 16, radios de 16 en filas y 24 en la tarjeta principal. Iconos lineales de 20 a 24 px con etiqueta |
| Gráficas | Una unidad por eje. Marcas reales, datos faltantes como huecos y línea sin suavizar. Banda de referencia con fechas cuando exista. Alternativa tabular y resumen para lector de pantalla |
| Acciones | Altura principal 52 px. Objetivos táctiles mínimos de diseño de 44 × 44 px. Una acción dominante por paso. Acción destructiva separada, con consecuencia y confirmación |
| Movimiento | Entrada breve que explica el cambio. Las cifras siempre muestran el valor final. Sin números rodantes, destellos ni fondos en movimiento continuo |

**Adaptación.** De 320 a 479 px usar una columna y respetar áreas seguras del dispositivo. Replegar pares de tarjetas a una columna con texto ampliado. En tableta habilitar lista y detalle. En escritorio, navegación lateral, agenda y detalle seleccionado con máximo de 1,160 px. La maqueta de revisión mantiene un teléfono centrado para inspeccionar el diseño móvil también desde escritorio.

## 3. Recorrido por pantallas

### A · Bienvenida y permisos

Tres pasos cortos. «¿Qué quieres resolver primero?», «¿Cómo es tu día?» y «¿Con qué datos empezamos?». Una opción principal por fila, «Ahora no» en cada dato opcional y opción de volver sin perder cambios. Si llega alguien de VIGORIX, ofrecer «Revisar lo que ya tengo» con conteos antes de importar. La demo y los datos reales nunca se mezclan.

### B · Hoy

En un iPhone de 390 × 844, los primeros 100 px contienen marca, fecha y perfil. El siguiente bloque de unos 250 px muestra un seguimiento activo. Para presión, el protagonista es «26 de 28 lecturas» y las siete columnas distinguen mañana y noche. El botón inferior abre la sesión faltante. Debajo, dos indicadores y la próxima comida o entrenamiento. Si la semana está completa, sustituir la acción por «Ver informe». Una medición parcial siempre dice «Parcial».

El encabezado permite alternar entre jornada habitual y turno largo. Mostrar exactamente qué se moverá. Un día sin tareas ofrece «Registrar» y «Explorar mi semana». No rellenar el inicio con gráficas vacías.

### C · Registro y presión

La hoja de registro llega desde abajo y ordena acciones por frecuencia elegida. Para presión, ofrecer «Medir ahora» y «Transcribir». La primera muestra postura, preparación, tiempo de reposo, acceso permanente a ayuda, primer par sistólica/diastólica, espera, segundo par y comprobante. El teclado es numérico, sin valor prellenado. El botón de guardar permanece encima del teclado. Guardar la primera lectura aun si se cierra la hoja.

En transcripción mostrar hora de cada toma, brazo y origen. Un aviso de unidad o inversión probable permite revisar sin autocorrección silenciosa. No descartar una cifra solo porque se aleje de la tendencia. El seguimiento cerrado enseña cobertura, promedio, tabla de tomas y exclusiones.

### D · Salud y laboratorio

Cada fila muestra último dato, fecha real, fuente y estado escrito. Al entrar, alternar 7 días, 28 días, 90 días, año e histórico. Tocar un punto conserva el dedo por debajo de la etiqueta y abre su origen. «Ver ese momento» alinea pulso, sueño y movimiento. La banda de sueño solo aparece cuando hay evidencia. Cambiar de métrica conserva el periodo compatible.

Para laboratorio, alternar entrada manual y lectura asistida futura. Mostrar recorte y valor propuesto juntos. Exigir confirmación de analito, signo, decimal, unidad, rango y fecha. Ocultar identificadores del documento. Eliminar el original por defecto después de confirmar. Un resultado sin rango conserva «Sin referencia del laboratorio». No recomendar nuevas pruebas por tener una tarjeta vacía.

### E · Comida

Selector Comida / Entreno. En Comida, mostrar qué está listo, cuántas porciones quedan y cuándo se planea comer. El plato abre ingredientes, cantidades, preparación, nutrientes y sustituciones. «Cambiar» compara dos opciones con tiempo, alérgenos, costo conocido y efecto en la compra. «Ya comí» permite editar la porción. A continuación aparece «Deshacer» y se mantiene la edición en el diario.

El editor de objetivos presenta escenario sugerido y personalizado, supuestos y botón «Ver cómo se calculó». Si requiere revisión, aparece la causa y una salida útil para planear sin cifras. En modo discreto se muestran porciones y horarios. Los indicadores de energía también se ocultan al exportar, salvo selección explícita.

### F · Entreno

La cabecera alterna duración completa y breve. Mostrar movimientos conservados y pospuestos antes de iniciar. En sesión se priorizan el nombre, la técnica, la serie actual, carga, repeticiones y un botón inferior grande. «Dolor o molestia» detiene el movimiento y permite salir. Tras guardar, el reloj se inicia sin bloquear el acceso a corregir la serie. Cancelar una sesión permite conservar lo ya realizado.

### G · Informe

Al entrar se ve el periodo y el último cálculo. Cada sección se puede abrir y quitar. El contador indica cuántas secciones saldrán. La vista previa reproduce el cuerpo completo. «Copiar para chat» y «PDF para consulta» explican sus diferencias en una línea. Después de un cambio pedir nueva revisión. Si se cancela el menú del sistema, volver sin mensaje de envío. La respuesta integrada futura permite abrir la evidencia de cada frase.

### H · Privacidad y recuperación

Mostrar dispositivo, última copia comprobada, alcance de permisos y último intercambio autorizado. El panel de ayuda explica qué ocurre si se pierde el teléfono, se borra el navegador o se olvida la clave. Bloqueo opcional con capacidades nativas donde existan. Borrar requiere mostrar categoría, fechas, cantidad, alcance de nube y consecuencias. Una copia externa no se puede retirar a distancia.

## 4. Animaciones que comunican estado

| Disparador | Comportamiento previsto | Duración | Con movimiento reducido |
|---|---|---|---|
| Cambiar pestaña | Opacidad y desplazamiento vertical de 6 px, conservar posición al regresar | 160 ms | Corte directo |
| Abrir registro | Fondo oscurecido y hoja desde 20 px. Atrapar foco y restituirlo al cerrar | 220 ms entrada y 160 ms salida | Sin desplazamiento |
| Guardar lectura | La única celda afectada se rellena al confirmar la transacción. El total se actualiza una vez | 180 ms | Texto y marca inmediata |
| Espera o descanso | Anillo basado en hora de fin, texto estable. Anunciar por voz solo inicio y final | Actualización a 1 Hz | Reloj textual sin anillo |
| Cambiar de jornada | Las tareas movidas se resaltan y muestran el horario anterior al lado | 200 ms | Comparación estática |
| Sustituir plato | Cambia solo el plato afectado, conserva posición y muestra variación de compras | 160 ms | Cambio inmediato |
| Moverse en gráfica | Cursor unido al dedo. Etiqueta en lado libre sin interpolar puntos inexistentes | Un cuadro por actualización | Selección puntual o tabla |
| Terminar seguimiento | El control de registrar cambia a revisar. Sin confeti ni valoración del resultado | 200 ms | Cambio de rótulo |
| Error o urgencia | Texto inmediato vinculado al campo o acceso a ayuda de máxima prioridad | 0 ms | Idéntico |

Usar una curva de salida suave y animar solo opacidad y transformaciones cuando sea posible. No esperar una transición para guardar datos, lanzar la hoja del sistema o mostrar ayuda. Respetar `prefers-reduced-motion`. Vibración opcional solo donde exista soporte y permiso.

## 5. Estados y criterios de aceptación

- **Vacío.** Ofrecer una acción específica y el motivo de pedir ese dato. Un cero solo representa un cero medido.
- **Sin conexión.** Mostrar último corte y lo guardado localmente. Mantener disponibles captura, cálculo y consulta local. Desactivar el envío remoto con motivo y permitir copiar.
- **Error al guardar.** Conservar el formulario y evitar «Listo». Reintentar con el mismo identificador. Si se interrumpe el cronómetro, recalcular por el reloj al volver.
- **Accesibilidad.** Objetivo [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/), contraste verificado, zoom al 200 %, VoiceOver, foco de teclado visible, sin gestos exclusivos. Confirmar lectura natural de 118 sobre 74 milímetros de mercurio.
- **Idiomas.** Probar español e inglés, decimal local, °C/°F si corresponde, unidades originales y cambio de día. Evitar abreviaturas ambiguas en informes.
- **Prueba de uso.** En una primera sesión, localizar una tarea en menos de diez segundos y registrar una comida habitual en dos acciones desde su tarjeta. Medir tiempo de interacción por separado de los tiempos de reposo exigidos. Son metas por verificar con personas.

[Siguiente · Arquitectura y migración](06-arquitectura.md)
