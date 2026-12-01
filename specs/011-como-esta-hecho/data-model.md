# Data Model: Cómo está hecho

## RouteMode (`GET /api/rutas`)

| Campo | Tipo | Descripción |
|---|---|---|
| `route` | `string` | Plantilla del App Router, por ejemplo `/[locale]/sitios/[slug]` |
| `kind` | `'page' \| 'handler' \| 'intercepted'` | Página, manejador (`route.ts`) o ruta interceptada (ventana) |
| `mode` | `'static' \| 'isr' \| 'dynamic'` | Generada en el build, regenerada cada `revalidate` segundos o en cada petición |
| `revalidate` | `number \| null` | Segundos de ISR |
| `prerendered` | `number` | Páginas generadas en el build (cada idioma cuenta) |
| `firstLoadJs` | `number \| null` | Bytes de JavaScript de la primera carga, sin comprimir |

## Métricas (dominio compartido)

| Métrica | Unidad | Buena | Mala | Rango aceptado |
|---|---|---|---|---|
| LCP | ms | ≤ 2500 | > 4000 | 0–120 000 |
| INP | ms | ≤ 200 | > 500 | 0–120 000 |
| CLS | sin unidad | ≤ 0,1 | > 0,25 | 0–50 |
| FCP | ms | ≤ 1800 | > 3000 | 0–120 000 |
| TTFB | ms | ≤ 800 | > 1800 | 0–120 000 |

## Store de la visita (`useVitalsStore`)

| Campo | Tipo | Descripción |
|---|---|---|
| `navigations` | `MeasuredNavigation[]` | Las 10 navegaciones más recientes, la última al final |
| `MeasuredNavigation.key` | `string` | `navigationId` de web-vitals o la página |
| `MeasuredNavigation.path` | `string` | Página sin `basePath`, sin consulta |
| `MeasuredNavigation.type` | `string` | `navigate`, `reload`, `back-forward`, `soft-navigation`… |
| `MeasuredNavigation.metrics` | `Partial<Record<Metric, { value, rating }>>` | Último valor de cada métrica |

## RumPayload (`POST /api/rum`)

| Campo | Tipo | Regla |
|---|---|---|
| `v` | `1` | Versión del formato |
| `navs` | `RumNavigation[]` | 1 a 10 |
| `RumNavigation.path` | `string` | Empieza con `/`, hasta 200 caracteres |
| `RumNavigation.type` | `string` | Uno de los tipos de navegación de web-vitals |
| `RumNavigation.metrics` | `Partial<Record<Metric, number>>` | Al menos una, en su rango |

## Línea EMF (una por navegación aceptada)

| Campo | Ejemplo |
|---|---|
| `_aws.CloudWatchMetrics[0].Namespace` | `ViajaCol/RUM` |
| `_aws.CloudWatchMetrics[0].Dimensions` | `[["Zone"]]` |
| `_aws.CloudWatchMetrics[0].Metrics` | `[{ "Name": "LCP", "Unit": "Milliseconds" }, …]` (solo las presentes) |
| `Zone` | `web` |
| `LCP`, `INP`, `CLS`, `FCP`, `TTFB` | Valores |
| `route`, `locale`, `navigation`, `event` | `/[locale]/sitios/[slug]`, `en`, `navigate`, `rum` |
| `rating_LCP`… | Calificación de cada métrica presente |
