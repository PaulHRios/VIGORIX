# Análisis opcional de Pulso

Este servicio es para una sola persona en un equipo de confianza. La app de GitHub Pages funciona sin él. Publicar el repositorio no lo activa. Requiere **Node.js 24** con `node:sqlite`, una cuenta de API independiente y un origen propio. No necesita paquetes externos.

La app calcula las cifras localmente. Después de tu autorización, el servidor admite solo líneas numéricas reconocidas del resumen y descarta el detalle. El modelo elige un dato prioritario y un tema de seguimiento entre opciones limitadas. La respuesta de hasta 90 palabras reproduce la medición original y dos mensajes predeterminados. No interpreta síntomas, confirma diagnósticos, modifica planes ni sustituye avisos urgentes. Si la respuesta falla la validación se conserva el informe local.

## Prueba sin red ni gastos

Desde la raíz del repositorio ejecuta `node server/test.mjs`. La prueba usa datos ficticios, respuestas simuladas y una base temporal en memoria. No abre puertos. Comprueba autorización, consentimiento, filtrado, alcance de archivos públicos, límites de gasto, reintentos, respuestas inaceptables y fallos de red.

## Instalación privada

1. Usa una copia de confianza del repositorio. Aísla el origen de otras aplicaciones. Para uso remoto, coloca un proxy HTTPS privado delante del servicio. Restringe el acceso a la red privada, conserva los encabezados Host y Origin originales, deshabilita la captura de cuerpos y encabezados sensibles, y aplica límites de conexión y de intentos de autenticación. El proceso solo escucha en `127.0.0.1`.
2. Crea un directorio fuera del repositorio, accesible solo por la cuenta del servicio. En sistemas Unix puedes usar `install -d -m 700 "$HOME/.pulso-private"`. Guarda la configuración en `$HOME/.pulso-private/server.env` con permisos 600. Mantén fuera del proyecto la base SQLite y sus archivos auxiliares.
3. Genera un token de acceso aleatorio, por ejemplo con `node -p "require('node:crypto').randomBytes(32).toString('base64url')"`. El navegador usa exclusivamente este token. Protege la clave del proveedor con un proyecto independiente, permisos mínimos y seguimiento de gasto. No la pegues en la app.
4. Elige un modelo con [salida estructurada](https://developers.openai.com/api/docs/guides/structured-outputs) y el [máximo esfuerzo de razonamiento compatible](https://developers.openai.com/api/docs/guides/reasoning) que quieras autorizar. No se cambia de modelo ni se reduce el esfuerzo ante un error. Verifica sus [precios vigentes](https://openai.com/api/pricing/) y las condiciones aplicables antes de habilitarlo.

El archivo privado debe incluir estas variables. Sustituye cada marcador. Los valores de presupuesto son ejemplos en centavos de dólar estadounidense.

```dotenv
PULSO_PORT=8787
PULSO_ORIGIN=http://127.0.0.1:8787
PULSO_DB=/ruta/privada/fuera/del/repositorio/uso.sqlite
PULSO_TOKEN=REEMPLAZAR_POR_EL_TOKEN_PRIVADO_DE_LA_APP
OPENAI_API_KEY=REEMPLAZAR_POR_LA_CLAVE_EXCLUSIVA_DEL_SERVIDOR
PULSO_MODEL=REEMPLAZAR_POR_EL_ID_GPT_COMPATIBLE
PULSO_EFFORT=REEMPLAZAR_POR_EL_ESFUERZO_COMPATIBLE
PULSO_MONTHLY_CENTS=500
PULSO_REQUEST_CENTS=50
PULSO_INPUT_CENTS_PER_M=REEMPLAZAR
PULSO_OUTPUT_CENTS_PER_M=REEMPLAZAR
```

Las dos últimas variables son tarifas enteras en centavos por millón de tokens. Usa la mayor tarifa aplicable y redondea hacia arriba. Por ejemplo, una tarifa hipotética de 2.50 USD por millón equivale a 250. Cambia el origen a la URL HTTPS privada exacta sin ruta ni diagonal final para usar el proxy. Solo se admite HTTP en la dirección de loopback del ejemplo con el puerto configurado. GitHub Pages se rechaza como origen de este servicio.

Arranca el proceso únicamente cuando hayas configurado las credenciales y aceptes el costo.

```sh
node --env-file="$HOME/.pulso-private/server.env" server/pulso.mjs
```

Abre `/pulso/` en ese mismo origen. No se comparten los datos del navegador con otra instalación. Si necesitas trasladarlos, usa el respaldo cifrado de Pulso. Abre Informe, revisa el resumen, excluye laboratorios, introduce el token privado y verifica modelo, saldo y máximo por consulta antes de autorizar el envío.

## Contrato y límites

- `GET /api/pulso/status` devuelve el modelo, el esfuerzo, el máximo por consulta y el saldo mensual en centavos. No contacta al proveedor.
- `POST /api/pulso/analyze` acepta JSON con `report` en formato Pulso 1 de hasta 12 KiB, `id` UUID v4 aleatorio por envío, `lang` igual a `es` o `en` y `consent` verdadero. Devuelve únicamente `text`. Ambas rutas requieren `Authorization: Bearer …` y mismo origen. Nunca agregues secretos o informes a la URL.
- Se admite una llamada en curso por proceso y hasta tres solicitudes admitidas por minuto. Se reservan centavos antes de contactar a OpenAI. Se estima un límite conservador por bytes de entrada más espacio de protocolo y 4,096 tokens de salida, incluido razonamiento. Con uso válido se registra el costo redondeado hacia arriba. Los fallos sin consumo verificable conservan la reserva completa. Nunca se reenvía el mismo identificador.
- El límite de la app depende de las tarifas configuradas. No sustituye el control de facturación del proveedor. La base conserva solo el hash de la solicitud aleatoria, el momento, el mes UTC y los centavos. No la elimines para reiniciar el servicio, pues perderías el control de duplicados y saldo.
- Errores 401 o 403 indican autorización o consentimiento insuficientes. 402 indica saldo o límite por solicitud insuficiente. 409 identifica un envío ya procesado. 413 o 422 indican tamaño excesivo o contenido no admitido. 429 limita frecuencia. 502 indica un problema del proveedor o una respuesta descartada. En todos los casos usa el resumen local y verifica el saldo antes de un nuevo envío.

El filtrado reduce el riesgo de identificación sin garantizar anonimato. Revisa siempre la vista previa. La llamada usa `store: false` y omite herramientas. OpenAI puede conservar registros de supervisión de abuso hasta 30 días por defecto, con excepciones. Consulta [controles de datos](https://developers.openai.com/api/docs/guides/your-data) y [facturación separada de ChatGPT](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform).
