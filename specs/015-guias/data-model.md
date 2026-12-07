# Data Model: Zona de guías

No hay datos persistentes nuevos. Las entidades son contenido estático de la app y una entrada del mapa de
zonas. Los esquemas viven en `apps/guias/src/features/guides/model/schema.ts` (Zod) y en
`packages/contracts/src/zones.ts`.

## GuideText (texto propio de una guía en un idioma)

| Campo | Tipo | Reglas |
|---|---|---|
| `intro` | `string[]` | 1–3 párrafos, cada uno de 40 a 600 caracteres. |
| `whenToGo` | `string[]` | 1–3 párrafos (temporadas secas y de lluvias, y qué cambia). |
| `gettingThere` | `string[]` | 1–3 párrafos (entradas por aire, tierra o agua). |
| `tips` | `string[]` | 3–5 consejos, cada uno de 20 a 240 caracteres. |

Sin precios, horarios ni fechas exactas (Assumptions de la spec).

## Guide (guía regional)

| Campo | Tipo | Reglas |
|---|---|---|
| `region` | `RegionSlug` | Una de las seis regiones del catálogo; única en la lista de guías. |
| `es`, `en` | `GuideText` | Los dos idiomas son obligatorios (constitución IV). |
| `highlights.sitios` | `string[]` | 3–6 slugs de `sitios`. |
| `highlights.platos` | `string[]` | 1–3 slugs de `platos`. |
| `highlights.experiencias` | `string[]` | 1–3 slugs de `experiencias`. |
| `highlights.fiestas` | `string[]` | 0–3 slugs de `fiestas`; vacío si la región no tiene fiestas (Insular). |

**Reglas entre entidades** (prueba `guides.test.ts`):

- Hay exactamente seis guías, una por región, en el orden de `regiones.json`.
- Cada slug existe en su categoría de `@viajacol/content` y su `region` es la de la guía (SC-002).
- Ningún slug se repite dentro de una guía.
- Si la región tiene fiestas en el catálogo, la guía destaca al menos una.

## ResolvedGuide (lo que pinta la página; derivado)

`getGuide(region, locale)` en `features/guides/model/guides.ts` devuelve:

| Campo | Origen |
|---|---|
| `region`, `name`, `summary`, `photo`, `departments` | Perfil de la región en `@viajacol/content` (`getDetail('regiones', …)`). |
| `text` | `Guide[locale]`. |
| `highlights` | Por categoría, las `CardItem` de `getCards(categoria, locale)` en el orden de la guía. |

`getGuideCards(locale)` devuelve las seis tarjetas del índice (nombre, resumen y foto de la región, y el
enlace `/guias/{región}`). Ambas funciones son puras; las páginas las llaman en el servidor.

## Mapeo de categoría a tipo del borrador

| Categoría del catálogo | `DraftKind` de «Agregar a Mi viaje» |
|---|---|
| `sitios` | `sitio` |
| `platos` | `plato` |
| `experiencias` | `experiencia` |
| `fiestas` | `fiesta` |

## ZoneSpec `guias` (entrada del mapa de zonas)

```json
"guias": {
  "owner": "guias",
  "assetPrefix": "/guias-static",
  "pages": ["/guias"],
  "api": ["/api/guias"],
  "devPort": 3103
}
```

Reglas de `validateZoneMap` que la afectan: rutas válidas y sin solapes con otras zonas, prefijo y puerto
únicos, y `/api/guias` reclamada para las rutas de operación. Como `/guias-static` empieza como la ruta
`/guias`, el reparto depende de que CloudFront evalúe antes los recursos; una prueba lo verifica en
`cdn.tf` (research D-02).
