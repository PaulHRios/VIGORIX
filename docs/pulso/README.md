# Guía de VIGORIX Pulso

[Aplicación](https://paulhrios.github.io/VIGORIX/pulso/) · [Código](../../public/pulso/) · [Pruebas](../../tests/) · [Importación de Salud de Apple](Apple-Salud.md)

## Tu primera semana

1. En Safari usa **Compartir → Añadir a pantalla de inicio**. Abre el icono y elige **Crear mi espacio**. Guarda una frase exclusiva de al menos diez caracteres. Para ensayar puedes elegir **Explorar sin guardar** y activar el guardado antes de salir. La sesión temporal se pierde al recargar.
2. En el perfil elige objetivo, equipo, actividad, preferencias y limitaciones. Los objetivos de peso son personales. El valor estimado del perfil se distingue del peso medido que se registra con **+**. La primera pantalla permite escoger dos indicadores.
3. Abre **Salud → Configurar 7 días**. Elige fecha de inicio, horarios y brazo. Registra dos tomas por sesión, mañana y noche. Los temporizadores de descanso y segunda lectura sobreviven al cierre en un espacio guardado. Para una medición anterior, usa **Transcribir otra hora**. Exporta los avisos al calendario si los quieres fuera de la app.
4. En **Plan → Comida → Preferencias** puedes priorizar pollo y platos rápidos, excluir grupos o ingredientes y pedir recetas sin azúcares añadidos. Puedes cambiar porciones, fijar platos, guardar preparaciones y registrar existencias. **Compras** descuenta existencias y porciones disponibles. Confirma manualmente los alimentos consumidos. Cierra el diario solo si está completo.
5. En **Plan → Entreno** elige una rutina y revisa equipo, duración y movimientos. Registra peso, repeticiones y esfuerzo. Una sesión puede pausarse y reanudarse. **Mi turno** adapta las opciones del día. **Mi progreso** alinea las últimas 12 semanas de peso, cintura y pruebas de fuerza comparables. **Compara tus jornadas** cruza los registros de energía y descanso posterior con tus turnos.
6. En **Informe** elige fechas y secciones. La vista previa distingue la revisión local del texto que vas a entregar. En **Chat** se usan días relativos y se pide una respuesta de hasta 90 palabras. Pulsa **Copiar y abrir ChatGPT**, elige el modelo o esfuerzo disponible, pega y confirma. Si el navegador bloquea la pestaña, toca de nuevo el enlace o usa Copiar. En **Consulta** se incluyen fechas. El PDF usa caracteres latinos y el TXT admite Unicode.
7. Descarga una copia desde **Perfil y datos** y conserva la clave por separado. Para cambiar de navegador o teléfono, transfiere el JSON cifrado, abre **Restaurar mi copia** y verifica los conteos. Restaurar reemplaza el espacio local completo. Descarga la copia anterior antes de confirmar.

## Qué significan los resultados

- La cobertura de presión mide sesiones completas y registros válidos. Las lecturas válidas adicionales entran en la media sin rellenar huecos de otras sesiones. El detalle permite corregir y excluir sin confundir un dato ausente con cero. La ficha de ayuda enlaza a la [American Heart Association](https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings).
- Sueño, pulso mínimo y pulso en reposo se registran por separado. Pulso usa intervalos documentados para relacionar sueño y frecuencia. El historial permite revisar ventanas diarias y mensuales de hasta diez años. Se conservan datos incompletos y marcas del laboratorio según el registro original.
- Los registros y la comparación con tu referencia personal son descriptivos. La app no diagnostica, prescribe, monitoriza en segundo plano ni valida que todo esté bien. Usa los servicios de emergencia si los necesitas. Las guías integradas se refieren a adultos de EE. UU. fuera de embarazo y posparto.
- Las 32 recetas se calculan con 34 ingredientes y valores generales de USDA. El catálogo muestra origen y unidades. Verifica las etiquetas reales, especialmente cuando hay alergias. La energía diaria se obtiene de los ingredientes. La referencia manual compara una cifra con el menú cuando hay suficiente información y se cumplen los criterios de uso. No ajusta porciones automáticamente para forzar una pérdida rápida o una meta de calorías.
- Hay 56 movimientos bilingües en el catálogo sin conexión. La biblioteca del entrenador clásico es independiente. El botón de importación acepta registros compatibles de VIGORIX y plantillas reconocibles. Las series y consumos incompatibles pueden omitirse. Se conserva el original.

## Privacidad y diferencias con el diseño inicial

La versión de Pages ejecuta la aplicación en el navegador. Usa IndexedDB, AES-GCM y una clave derivada localmente con PBKDF2. Solo se guardan datos cifrados en el espacio persistente de Pulso. El registro manual, los menús, la importación, los cálculos y la generación del PDF funcionan sin un servidor de datos. El sitio sirve archivos públicos. El caché sin conexión se limita a recursos de la app. Para actualizar cierra las ventanas de Pulso y abre de nuevo con internet.

- GitHub Pages comparte origen con otros proyectos de la misma cuenta. El cifrado protege el archivo guardado. No aísla una sesión desbloqueada de código malicioso, extensiones o personas con acceso al dispositivo. Para información sensible usa un origen privado dedicado y revisado. Las funciones de cuenta de la aplicación clásica conservan su propio almacenamiento.
- El candado recarga la app y exige de nuevo la clave. El bloqueo por inactividad se revisa también al volver del segundo plano. El modo discreto oculta cifras en vistas concretas. Los informes, el portapapeles, los archivos originales de Apple y el calendario están fuera del almacén cifrado. Comprueba el destino antes de compartir.
- Hay un espacio por navegador. Dos pestañas no pueden sobrescribir silenciosamente el mismo estado. La restauración es manual y no reconcilia cambios hechos en dos teléfonos. El navegador puede eliminar el almacenamiento. La copia es esencial.
- El [servidor opcional](../../server/README.md) es para una instalación propia, con límites de uso y autorización por análisis. El [lector iOS](../../ios/README.md) necesita Xcode, configuración del proyecto, firma y permisos. La web importa archivos elegidos por la persona. No hay sincronización de HealthKit en segundo plano, cuenta en la nube ni cargos automáticos.
- La publicación corresponde a una primera versión de bienestar. Quedan fuera la validación clínica, las pruebas longitudinales en hardware físico y los ensayos con voluntarios. Las pruebas automáticas usan registros ficticios.

## Diseño original

Estos siete capítulos documentan el alcance propuesto y las opciones futuras. Los plazos, el prototipo, la separación de entornos y los criterios de validación corresponden a la etapa de diseño. Para usar la versión disponible sigue la guía anterior.

1. [Producto y recorridos](01-producto.md)
2. [Seguimiento de salud](02-salud.md)
3. [Nutrición y entrenamiento](03-planes.md)
4. [Informes y conexiones](04-informe.md)
5. [Interfaz y animaciones](05-interfaz.md)
6. [Arquitectura y migración](06-arquitectura.md)
7. [Entrega y casos de prueba](07-entrega.md)
