# Contrato: `/ViajaCol/api/asistente` (spec 012, v1)

Lo atiende la zona web y lo usan las tres zonas por el mismo origen. Los esquemas están en
`packages/contracts/src/asistente.ts`; el detalle de cada campo, en [data-model.md](../data-model.md).

## `POST /ViajaCol/api/asistente`

- **Cabeceras**: `content-type: application/json`. El navegador manda `sec-fetch-site: same-origin`; si dice
  `cross-site` o `same-site`, la respuesta es `403`.
- **Sesión**: opcional. Si existe, el servidor suma el contexto de los viajes de esa persona.
- **Cuerpo**: `AssistantRequest`.

```json
{
  "locale": "es",
  "zone": "guias",
  "messages": [{ "role": "user", "content": "¿Qué platos típicos tiene el Pacífico?" }]
}
```

### Respuesta correcta: `200`, `application/x-ndjson`, `cache-control: private, no-store`

Un evento por línea, en este orden: `delta`*, `cards`, `done`. Si el proveedor falla antes de dar texto, llega un
solo `error`.

```text
{"type":"delta","text":"En el Pacífico se come "}
{"type":"delta","text":"el encocado de pescado [2] y el arroz atollado [5]…"}
{"type":"cards","cards":[{"kind":"plato","slug":"encocado-de-pescado","name":"Encocado de pescado","region":"Pacífica","href":"/ViajaCol/platos/encocado-de-pescado","addable":false,"window":null}]}
{"type":"done","outcome":"ok"}
```

### Errores sin streaming (JSON)

| Estado | Cuerpo |
|---|---|
| 400 | `{"error":"entrada"}` |
| 403 | `{"error":"origen"}` |
| 429 | `{"error":"limite","scope":"minuto","retryAfter":42}` (también `Retry-After: 42`) |
| 503 | `{"error":"no-disponible"}` |

## `GET /ViajaCol/api/asistente`

Salud para la prueba de humo; no llama al modelo ni toca los contadores.

```json
{ "status": "ok", "zone": "web", "provider": "workers-ai" }
```

## Garantías

- El texto de los mensajes y de las respuestas no entra a ningún registro.
- Toda tarjeta existe en el catálogo y su `href` abre una página real.
- El servicio nunca modifica Mi viaje.
- Cambio de versión: un campo nuevo opcional es compatible; quitar o renombrar uno es una v2.
