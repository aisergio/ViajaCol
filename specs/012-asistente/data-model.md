# Data Model: Asistente de viaje con IA (spec 012)

Los esquemas viven en `packages/contracts/src/asistente.ts` (Zod) y los usan el Route Handler, el caso de uso y el
lector del cliente.

## AssistantRequest (cuerpo del POST)

| Campo | Tipo | Reglas |
|---|---|---|
| `locale` | `'es' \| 'en'` | Idioma de la página; la respuesta sale en ese idioma |
| `zone` | `'web' \| 'eventos' \| 'guias'` | Zona donde se abrió el panel; solo para el registro |
| `messages` | `AssistantTurn[]` | Entre 1 y 6 turnos; el último es de la persona |

## AssistantTurn

| Campo | Tipo | Reglas |
|---|---|---|
| `role` | `'user' \| 'assistant'` | Alternados; el último es `user` |
| `content` | `string` | `user`: 1 a 500 caracteres, sin solo espacios; `assistant`: hasta 1.200 caracteres |

## AssistantEvent (una línea NDJSON de la respuesta)

| `type` | Campos | Cuándo |
|---|---|---|
| `delta` | `text: string` | Cada fragmento de texto del modelo |
| `cards` | `cards: AssistantCard[]` (0 a 4) | Al terminar el texto, con las citas válidas |
| `done` | `outcome: 'ok' \| 'incompleta'` | Fin del stream (`incompleta` si se cortó a los 20 s con texto parcial) |
| `error` | `code: 'proveedor' \| 'tiempo'` | El proveedor falló o no respondió a tiempo, sin texto |

## AssistantCard

| Campo | Tipo | Reglas |
|---|---|---|
| `kind` | `'sitio' \| 'fiesta' \| 'plato' \| 'experiencia' \| 'guia'` | Tipo del catálogo |
| `slug` | `string` | Existe en el catálogo para ese tipo (o una de las 6 regiones si es `guia`) |
| `name` | `string` | Nombre en el idioma de la página |
| `region` | `string` | Nombre de la región |
| `href` | `string` | Ruta bajo `/ViajaCol`, con `/en` en inglés |
| `addable` | `boolean` | `true` para sitio, fiesta, plato y experiencia (los que acepta Mi viaje); `false` en guías |
| `window` | `{ start, end } \| null` | Fechas de la próxima edición (fiestas), para «Coincide con tus fechas» |

## AssistantError (respuesta JSON sin streaming)

| Código HTTP | `error` | Cuándo |
|---|---|---|
| 400 | `entrada` | El cuerpo no cumple `AssistantRequest` |
| 403 | `origen` | La petición viene de otro sitio |
| 429 | `limite` | Se pasó un límite; trae `retryAfter` (segundos) y `scope` (`minuto`, `dia` o `sitio`) |
| 503 | `no-disponible` | Sin token o proveedor sin configurar |

## Candidate (solo en el servidor)

`{ n, kind, slug, name, region, summary, when, href, addable, window }`: el número `n` (1 a 14) es el que cita el
modelo; `when` es el mes o las fechas de edición en texto, para el prompt.

## TripContext (solo en el servidor, por mensaje)

Hasta 3 viajes: `{ name, start, end, regions[], items: { kind, name }[] (máx. 10) }`. Sin correo ni nombre de la
persona. No se guarda.

## LimitCounter (tabla `viajacol-assistant-limits`)

| Atributo | Tipo | Descripción |
|---|---|---|
| `pk` | S | `v#{hmac}#m#{AAAAMMDDHHmm}`, `v#{hmac}#d#{AAAAMMDD}` o `site#d#{AAAAMMDD}` |
| `c` | N | Contador (`ADD 1` con condición `< max`) |
| `expiresAt` | N | Época en segundos: minuto + 120 s; día + 2 días (TTL) |

## AssistantConfig (variables de entorno de web)

| Variable | Ejemplo | Descripción |
|---|---|---|
| `ASSISTANT_PROVIDER` | `workers-ai` | `workers-ai`, `bedrock` o `simulado`; sin valor, `simulado` (local y CI) |
| `ASSISTANT_MODEL` | `@cf/google/gemma-4-26b-a4b-it` | Modelo del proveedor (`us.amazon.nova-2-lite-v1:0` en Bedrock) |
| `ASSISTANT_CF_ACCOUNT_ID` | (de `var.cloudflare_account_id`) | Cuenta de Cloudflare para Workers AI |
| `ASSISTANT_TOKEN_PARAM` | `/viajacol/web/workers-ai-token` | Parámetro SSM con el token |
| `ASSISTANT_LIMITS_TABLE` | `viajacol-assistant-limits` | Tabla de contadores |
| `ASSISTANT_LIMITS` | `6,30,250` | Por minuto, por día y del sitio por día |

## Conversación en el cliente (`assistantStore`, `sessionStorage`)

`{ turns: { id, role, content, status: 'ok' | 'streaming' | 'incompleta' | 'error', cards[] }[], open: boolean }`.
Se borra al cerrar la pestaña o con «Nueva conversación»; al servidor solo viajan los últimos 6 turnos completos.
