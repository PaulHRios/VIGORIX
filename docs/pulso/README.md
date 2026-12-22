# VIGORIX Pulso

**Una app para decidir qué hacer hoy y entender qué cambió con el tiempo.** Reúne el entrenamiento y la alimentación de VIGORIX con mediciones, recuperación e informes que se pueden revisar antes de compartir.

Propuesta de producto e interfaz · 22 de diciembre de 2026 · Español e inglés previstos · Primera población de referencia, adultos en EE. UU.

[Maqueta navegable en GitHub Pages](https://paulhrios.github.io/VIGORIX/pulso/) · [Código de la maqueta](../../public/pulso/index.html) · [Prueba de lógica](pruebas.cjs)

## Prueba la idea en dos minutos

1. En **Hoy**, abre **Registrar presión**. Simula el reposo y las dos tomas. Comprueba cómo cambia el promedio de 26 a 28 lecturas desde **Salud**.
2. En **Mi turno**, aplica la jornada larga. La cena se mueve y el entrenamiento se acorta. En **Plan**, cambia el plato y revisa qué ingredientes faltan.
3. En **Entreno**, completa un bloque, sal y vuelve. La demo conserva el avance mientras esté abierta.
4. En **Informe**, quita una sección y abre el texto completo. Puedes copiar el ejemplo para un chat. El botón superior de ajustes reinicia la demostración.

**Alcance.** Esta entrega contiene el plan y una maqueta móvil en español con datos ficticios en memoria. La aplicación actual queda intacta. La maqueta no captura información real ni mide signos, y funciona sin conexión a Apple Salud ni a servicios de IA. Los temporizadores son simulados. Los capítulos siguientes especifican la implementación futura.

## Plan de construcción

| Capítulo | Decisiones que resuelve |
|---|---|
| [01 · Producto y auditoría](01-producto.md) | Qué conservar de VIGORIX y SinGym, cómo priorizar la jornada y qué funciones nuevas valen la pena |
| [02 · Salud y línea base](02-salud.md) | Presión en siete días, pulso y sueño, cintura, fuerza, capacidad aeróbica, laboratorios y seguimiento a diez años |
| [03 · Alimentación y entrenamiento](03-planes.md) | Objetivos, límites de personalización, menú verificable, preparación, compra y progresión |
| [04 · Informe y conexiones](04-informe.md) | Formato para chat y consulta, prompt y respuesta de ejemplo, Apple Salud y API opcional |
| [05 · Interfaz y animación](05-interfaz.md) | Pantallas, navegación, componentes, tiempos, accesibilidad, modo nocturno y estados de error |
| [06 · Arquitectura y migración](06-arquitectura.md) | Contratos, migración reversible, datos locales, nube opcional y privacidad |
| [07 · Ejecución y pruebas](07-entrega.md) | Fases, entregables, esfuerzo, criterios de salida, pruebas y reversión |

## Qué construir primero

Iniciar con un ciclo que se pueda comprobar de principio a fin. Una persona empieza un seguimiento de presión, registra una toma, continúa después de una interrupción, corrige una cifra, genera el informe y recupera su copia en otro dispositivo. El primer ciclo debe funcionar sin un modelo de IA. La siguiente entrega incorpora turnos, comida y entreno sin perder los registros anteriores.

Para ejecutar la prueba de lógica desde la raíz, usar `node docs/pulso/pruebas.cjs`. Evalúa los flujos simulados y las combinaciones del informe con una interfaz mínima de prueba. La revisión visual en dispositivos reales se realiza por separado.
