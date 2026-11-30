# Data Model: Recomendador con clima

## Preferences (estado local del asistente)

| Campo | Tipo | Regla |
|---|---|---|
| `start` | `YYYY-MM-DD` | De hoy (Colombia) a un año después |
| `climate` | `'calido' \| 'templado' \| 'frio' \| 'igual'` | Una opción |
| `interests` | `('naturaleza' \| 'cultura' \| 'fiestas' \| 'comida' \| 'experiencias')[]` | Al menos uno |
| `days` | `3 \| 7 \| 14` | Una opción |

## ClimateResponse (`GET /api/clima/{desde}/{dias}`)

| Campo | Tipo | Descripción |
|---|---|---|
| `mode` | `'forecast' \| 'typical'` | Pronóstico (inicio a 16 días o menos) o clima típico |
| `from`, `to` | `YYYY-MM-DD` | Días que cubre el pronóstico, o el mes del clima típico |
| `places` | `PlaceClimate[]` | Uno por lugar con datos |
| `source` | `string` | «Open-Meteo (CC BY 4.0)» |

### PlaceClimate

| Campo | Tipo | Descripción |
|---|---|---|
| `key` | `string` | `sitios/{slug}` o `experiencias/{slug}` |
| `max`, `min` | `number` | Máxima y mínima medias, en °C, redondeadas |
| `rain` | `number \| null` | Pronóstico: probabilidad máxima de lluvia (%) |
| `rainyDays` | `number \| null` | Clima típico: días del mes con 1 mm o más |

## RegionSuggestion (derivado)

| Campo | Tipo | Descripción |
|---|---|---|
| `region` | `RegionSlug` | Región sugerida |
| `climate` | `{ max, min, floor, rain, rainyDays } \| null` | De sus lugares sugeridos: máxima y mínima promedio, `rain` la probabilidad más alta y `rainyDays` el promedio |
| `places` | `PlaceSuggestion[]` | Sitios y experiencias, del mejor al peor y, si empatan, por nombre |
| `festivals` | `FestivalSuggestion[]` | Fiestas con edición en las fechas |
| `dishes` | `DishSuggestion[]` | Platos de la región (si eligió comida) |
