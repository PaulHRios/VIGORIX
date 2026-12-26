[Índice](README.md) · 06 / Desarrollo

# Arquitectura y migración

La primera prueba de arquitectura consiste en guardar una serie sin señal, cerrar la app, volver a abrirla y encontrar exactamente una serie. La segunda consiste en recuperar el historial en otro dispositivo sin perder unidades, fechas ni procedencia. Ambas deben pasar antes de habilitar la sincronización.

## Dos entornos con límites claros

**Demostración en GitHub Pages.** La maqueta actual es HTML autónomo en public/pulso. Al pasar al producto, conservar React 18, Vite, Tailwind, HashRouter y las traducciones actuales. Compilar con `VITE_BASE_PATH=/VIGORIX/` y un punto de entrada independiente que solo importe escenarios ficticios en memoria. Ofrecer controles con opciones simuladas, botón de reinicio y distintivo permanente «Demo». Excluir de esa compilación el acceso al historial, importaciones, texto libre, autenticación, envío de informes y clientes de red. Eliminar cualquier dependencia de datos locales reales en las pruebas y capturas. Probar la demostración por separado antes de reemplazar una publicación existente.

**Uso personal.** Desplegar en un origen HTTPS exclusivo o en una aplicación nativa. Dos proyectos en rutas distintas de un mismo host pueden compartir almacenamiento por la [política de mismo origen](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy). Un prefijo en las claves ayuda a organizarlas, pero no a aislarlas. Servir código, fuentes y recursos desde el origen autorizado. Evitar llamadas a terceros al abrir ejercicios, telemetría con valores, informes en enlaces y secretos en [variables expuestas por Vite](https://vite.dev/guide/env-and-mode).

## Incorporación gradual al código existente

1. Agregar TypeScript con `allowJs`, comprobación estricta en archivos nuevos y `tsc --noEmit` en integración continua. Mantener las páginas JSX mientras se extraen las reglas. Caracterizar primero las funciones actuales con entradas y salidas reproducibles.
2. Crear `src/domain/` para contratos, normalización, cálculo y reglas puras. Recibir el reloj, zona, versión del catálogo y política como parámetros. Encapsular `workoutGenerator.js`, `strength.js`, `dietGenerator.js` y `shoppingList.js` de `src/utils/`. Separar la generación del plan de su evaluación de seguridad.
3. Concentrar en `src/application/` casos como `recordSet`, `recordMeasurement`, `reviewImport` y `buildReport`. Cada operación valida la entrada en ejecución, comprueba permisos y escribe mediante una interfaz de repositorio. El resultado distingue guardado local, pendiente de sincronización, conflicto y error.
4. Implementar adaptadores en `src/infrastructure/` para memoria, IndexedDB, lectura heredada y nube opcional. Las pantallas en `src/features/` consultan el mismo servicio. Sustituir primero las llamadas directas de `SessionPage.jsx` y persistir el borrador tras cada serie. Al reabrir, reconstruir el descanso desde su hora de término.

## Contratos de datos v1

Cada registro lleva `schemaVersion`, `id` estable, `profileId`, `source`, `sourceId` si existe, `revision`, `createdAt`, `updatedAt` y `deletedAt` opcional. Los esquemas de entrada validan tipos, tamaños, unidades y relaciones. Un campo ausente conserva su significado de desconocido. Las versiones futuras incompatibles se explican antes de modificar la base.

| Entidad | Contenido e invariantes |
| --- | --- |
| `Profile` y `Goal` | Preferencias, unidades, restricciones, vigencia y revisión de la meta. Un cambio afecta planes futuros. |
| `Observation` | Métrica, magnitud y unidad originales, valor normalizado, instante o intervalo, calidad y contexto. Presión guarda sistólica y diastólica juntas, con sesión y orden de lectura. |
| `ProtocolRun` | Versión del protocolo, ventanas, observaciones asociadas y motivos de exclusión. Las lecturas excluidas siguen consultables. |
| `Plan` y `Session` | Plantilla versionada, copia al iniciar, estado, series con carga y unidad, repeticiones y esfuerzo opcional. Conservar ejercicios retirados en la copia. |
| `FoodEntry` | Consumo confirmado, porción, base cruda o cocida, nutrientes conocidos y versión de la fuente. Marcar cobertura incompleta. |
| `Insight` y `Report` | Periodo, referencias a registros y revisiones, versión de cálculo, cobertura y fecha. Invalidar derivados tras correcciones. |
| `Consent` | Finalidad, destinatario, categorías, vigencia, versión del aviso y revocación. |

**Tiempo y turnos.** Conservar el instante UTC, zona IANA y desplazamiento observado. Una fecha sin hora conserva precisión diaria. Un turno de 22 a 6 se agrupa por su inicio para revisar actividad, mientras cada medición mantiene la fecha local original. Anclar cada protocolo a su propia zona y ventanas. En cambios de horario, distinguir horas repetidas por desplazamiento y pedir confirmación ante horas inexistentes. Una ventana omitida queda vacía.

**Duplicados.** Indexar por perfil, origen e identificador externo estable. Reimportar la misma revisión es inocuo. Sin identificador, comparar tipo, dispositivo, intervalo, unidad y valor normalizados para proponer coincidencias. Conservar lecturas sucesivas idénticas cuando su posición en la sesión difiera. Para actividad superpuesta elegir una fuente por intervalo y registrar cuál prevaleció.

## Migración reversible

Partir del [código revisado de VIGORIX](https://github.com/PaulHRios/VIGORIX/tree/10c3be0d452042f1cbe14a9760ffa3ffb8258c24/src). Crear un exportador en el origen anterior que lea exclusivamente las claves autorizadas y genere un archivo cifrado recuperable. Importarlo en el nuevo origen con selección explícita de perfil. La exportación de `AccountPage.jsx` añade el perfil al JSON local, pero `importLocalData` solo repone tres colecciones y omite el diario.

| Procedencia | Transformación |
| --- | --- |
| `storageService.js` | Leer `gymai.routines.v1`, `gymai.logs.v1` y `gymai.bodyweight.v1` completas. Separar planes alimenticios y rutinas. Preservar series sueltas sin inventar sesiones. |
| `userProfile.js` y `dailyDietLog.js` | Leer `vigorix.userProfile.v1` y `vigorix.dietLog.v1`. Mantener `dateKey` y `when`. Identificar los extras como registro parcial. |
| Supabase previo | Con sesión verificada, paginar `saved_routines`, `workout_logs` y `body_metrics`. Mostrar conteos locales y remotos por separado antes de combinarlos. |
| [SinGym opcional](https://github.com/PaulHRios/SinGym/tree/6f51b7c129a5d2905de8cb7a1a327eacf83d65ac) | Cotejar sus 179 variantes por identificador, movimiento y equipo. Importar `favorite_plans_v2` como plantillas y `custom_exercises_v1` como ejercicios propios. Revisar coincidencias ambiguas. |

El almacenamiento local previo recorta a 500 series, 500 pesos y 1,500 entradas alimenticias. Mostrar el intervalo realmente recuperado. Validar el archivo en un área temporal, tratar texto como contenido sin formato y presentar altas, coincidencias, conflictos y rechazos. Al confirmar, escribir por lote en una base nueva, verificar conteos y relaciones, luego activar esa base. Mantener intacto el origen anterior. Deshacer por lote conserva cambios posteriores y pide revisión cuando existan dependencias.

## Privacidad, recuperación y nube opcional

Usar [transacciones IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Basic_Terminology) y esperar su confirmación antes de mostrar «Guardado». Si falta espacio, conservar el borrador en pantalla, explicar el error y ofrecer respaldo. Solicitar persistencia cuando esté disponible y mostrar fecha del último respaldo comprobado. El navegador puede [eliminar almacenamiento local](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).

Cifrar registros y respaldos con una biblioteca auditada y claves separadas del contenido. Bloquear por inactividad, explicar el riesgo de perder la clave y ensayar recuperación. Una sesión desbloqueada sigue expuesta a código malicioso según [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html). Aplicar política estricta de contenido y limitar la caché sin conexión a recursos estáticos. Permitir consultar, exportar y borrar por categoría. Revocar un permiso cancela envíos pendientes. Las copias ya compartidas pueden permanecer con el destinatario.

Sincronizar solo tras consentimiento específico. En Supabase exigir [seguridad por fila](https://supabase.com/docs/guides/database/postgres/row-level-security) por propietario en cada operación. Guardar el cambio local y su operación pendiente en una transacción. Reintentar con el mismo `operationId` y comprobar `baseRevision` en el servidor. Si dos equipos corrigen la misma lectura, conservar ambas versiones y solicitar resolución antes de recalcular. Propagar marcas de borrado para impedir que un dispositivo desconectado restaure registros eliminados. Una sesión vencida pausa la cola del perfil.

## Prueba de salida

Automatizar reimportación doble, cierre durante escritura, mezcla de kg y lb, cambio de horario, falta de cuota, archivo dañado y restauración completa en otro navegador. Probar dos cuentas sin acceso cruzado y un borrado con un dispositivo desconectado. En la demo verificar que ningún flujo lea datos previos ni envíe peticiones con registros. Bloquear la publicación ante pérdida silenciosa, duplicados o diferencias de conteo sin explicación.

[Siguiente · Ejecución y pruebas](07-entrega.md)
