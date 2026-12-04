# Contrato: interfaz HTTP de «Mi viaje» v1 (zona web)

La usa el diálogo «Agregar a Mi viaje» desde cualquier zona. Las respuestas son JSON y siempre llevan
`Cache-Control: private, no-store`. Las dos rutas:

- rechazan con **403** `{ "error": "origen" }` toda petición cuyo `Sec-Fetch-Site` no sea `same-origin`,
  o cuyo `Origin` no sea el del sitio cuando el navegador no envía `Sec-Fetch-Site`;
- verifican la sesión dentro de la ruta (`getSessionUser`) y toman el usuario de la sesión, nunca del
  cuerpo;
- sin sesión responden **401** `{ "error": "sin-sesion" }` y borran la cookie indicadora, como
  `/api/cuenta/yo`;
- ante una falla de infraestructura responden **503** `{ "error": "no-disponible" }`.

## `GET /ViajaCol/api/mi-viaje/viajes`

Lista los viajes del usuario (resumen).

**200**

```json
{ "trips": [{ "tripId": "3f0c…", "name": "Caribe en enero", "startDate": "2027-01-10", "endDate": "2027-01-17", "count": 4 }] }
```

## `POST /ViajaCol/api/mi-viaje/viajes/{tripId}/elementos`

Agrega una ficha del catálogo al viaje. El nombre de la ficha sale del catálogo del servidor, nunca del
navegador.

**Cuerpo** (≤ 1 KB, `content-type: application/json`):

```json
{ "locale": "es", "kind": "fiesta", "slug": "carnaval-de-barranquilla", "day": 2 }
```

`day` es opcional (entero 0–29 o `null`). Con `day`, la ficha queda en ese día; sin él, va a «sin día».

| Respuesta | Cuándo |
|---|---|
| **201** `{ "ok": true }` | Agregada |
| **400** `{ "error": "invalido" }` | Cuerpo inválido, `tripId` o `slug` con formato inválido, ficha inexistente o cuerpo de más de 1 KB |
| **404** `{ "error": "no-encontrado" }` | El viaje no existe o no es del usuario |
| **409** `{ "error": "duplicado" \| "limite" \| "conflicto" }` | Ya estaba, el viaje llegó al límite, o la escritura chocó con otra |

## Adaptador HTTP (zona eventos)

`createHttpTripActions(basePath)` implementa `AddToTripDialogActions`:

- `list()` → `GET …/viajes`. Con 200 devuelve `{ ok: true, trips }`, validado con el esquema; con 401,
  `sin-sesion`; con cualquier otra respuesta o falla de red, `no-disponible`.
- `add(locale, tripId, kind, slug, day?)` → `POST …/elementos`. Con 201 devuelve `{ ok: true }`; con un
  error, su código del contrato; con una respuesta inesperada, `no-disponible`.
