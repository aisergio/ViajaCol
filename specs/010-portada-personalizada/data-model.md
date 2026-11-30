# Data Model: Portada personalizada

No hay tablas nuevas. La portada lee la tabla `trips` (spec 007) a través de la API y las ediciones
(spec 005) con `editionsQuery`.

## NextTripResponse (`GET /api/mi-viaje/proximo`)

| Campo | Tipo | Descripción |
|---|---|---|
| `trip` | `NextTripSummary \| null` | El viaje que empieza antes entre los que terminan hoy o después; `null` si no hay |
| `more` | `number` | Cuántos viajes futuros más tiene el usuario |

### NextTripSummary

| Campo | Tipo | Descripción |
|---|---|---|
| `tripId` | `string` | Identificador del viaje (enlace a `/mi-viaje/{tripId}`) |
| `name` | `string` | Nombre del viaje |
| `startDate`, `endDate` | `YYYY-MM-DD` | Fechas del viaje |
| `travelers` | `number` | Viajeros |
| `itemCount` | `number` | Total de elementos |
| `kinds` | `Record<'sitio' \| 'fiesta' \| 'plato' \| 'experiencia' \| 'nota', number>` | Elementos por categoría |

## Reglas del próximo viaje (`pickNextTrip`)

- Candidatos: viajes con `endDate ≥ hoy` (fecha de Colombia).
- Orden: `startDate` ascendente, luego `name` y luego `tripId` (estable).
- `trip` = el primero; `more` = los demás candidatos.

## FestivalInDates (derivado en el cliente)

| Campo | Tipo | Descripción |
|---|---|---|
| `slug` | `string` | Fiesta del catálogo |
| `name`, `place` | `string`, `string \| null` | Del catálogo, en el idioma de la página |
| `start`, `end` | `YYYY-MM-DD` | Fechas de la edición |
| `estimated` | `boolean` | `status === 'estimated'` |
| `day` | `number` | Día del viaje (desde 0) en que conviene agregarla (`suggestedTripDay`) |

`festivalsInDates(trip, editions, names)` devuelve `{ status: 'list' | 'none' | 'beyond', festivals,
total }`:

- `beyond` si el viaje empieza después de `coverageEnd`;
- `none` si ninguna edición se cruza;
- `list` con hasta cuatro fiestas en orden de inicio, más el `total` de fiestas que se cruzan.

## HomeMode (derivado en la puerta)

`'session' | 'draft' | 'none'`: cookie `viajacol.con_sesion=1` → `session`; borrador con elementos en
`viajacol:mi-viaje-borrador` → `draft`; si no, `none`.

## NewsSeen (`localStorage`: `viajacol:novedades-vistas`)

| Campo | Tipo | Descripción |
|---|---|---|
| valor guardado | `YYYY-MM-DD` | Fecha de la noticia más reciente ya vista |
| `previous` (en memoria) | `YYYY-MM-DD \| null` | El valor guardado al cargar esta página; `null` en la primera visita |

Una noticia es nueva si `previous !== null` y su fecha es posterior a `previous`.
