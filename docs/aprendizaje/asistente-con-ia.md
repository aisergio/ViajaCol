# Asistente con IA en un sitio de microfrontends

Guía de la spec 012. Explica cómo un componente compartido usa un servicio de una sola zona, cómo se ancla un
modelo al catálogo para que no invente, y cómo se separa el proveedor del modelo.

## 1. Un botón en tres zonas, un servicio en una

- El botón (`AssistantLauncher`) es una isla de cliente del paquete del catálogo. Cada zona lo monta en su
  layout, dentro de su proveedor de «Agregar a Mi viaje».
- El servicio (`/ViajaCol/api/asistente`) vive solo en la zona web. Desde eventos o guías, el `fetch` va al
  mismo origen y CloudFront lo reparte a web: no hace falta CORS, y la cookie de sesión viaja sola.
- Las tarjetas usan el `AddToTripButton` de la zona donde está la persona: en web, sus Server Actions; en las
  demás, la interfaz HTTP de Mi viaje. El asistente no sabe cuál es.

## 2. Anclar el modelo al catálogo

1. El servidor elige hasta 14 **candidatos**: fichas con mejor puntaje para la pregunta, regiones y meses
   nombrados, y el viaje de quien tiene sesión.
2. Les pone número y se los pasa al modelo como única fuente, con reglas: cita `[n]`, no inventes, quédate en el
   tema.
3. Al terminar, el servidor convierte las citas válidas en tarjetas. Un número que no existe se ignora, así que
   ninguna tarjeta enlaza a algo inventado.

Es una recuperación (RAG) sin índice vectorial: con 96 fichas basta un puntaje por palabras, región y mes.

## 3. El proveedor detrás de un puerto

```text
askAssistant ──► ModelProvider.stream(system, messages, signal)
                    ├── workers-ai  (fetch + SSE, token en SSM)
                    ├── bedrock     (ConverseStream con el rol de la función)
                    └── simulado    (pruebas, E2E y local)
```

El caso de uso no conoce el proveedor, así que las pruebas corren igual con cualquiera. Producción elige uno con
`ASSISTANT_PROVIDER`, que fija Terraform.

## 4. Respuesta progresiva con NDJSON

Una línea JSON por evento: `delta` (texto), `cards`, `done` o `error`. El cliente lee el `ReadableStream` de
`fetch` y une las líneas que llegan partidas. Es más simple que SSE con `EventSource`, que no admite POST.

## 5. Costo y abuso

- **Límites:** contadores atómicos en DynamoDB (`UpdateItem ADD` con condición) por minuto, por día y por sitio.
- **Visitante:** un HMAC de la IP con sal diaria. Sin cookies, y no permite seguir a nadie entre días.
- **Tope del modelo:** `max_tokens` de 400 y corte a los 20 s.
- **Workers AI en el plan Free:** pasar de la asignación diaria hace fallar la llamada, nunca cobrar.

## 6. Para probarlo

Ver [`specs/012-asistente/quickstart.md`](../../specs/012-asistente/quickstart.md).
