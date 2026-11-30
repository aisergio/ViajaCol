# Data Model: Mapa 3D de sitios

## Departamentos (`packages/content/data/geo/departamentos.json`, generado)

```ts
type MapData = {
  source: string;            // «Natural Earth 1:10m Admin 1 (dominio público)»
  width: number;             // 1000
  height: number;            // alto proyectado
  projection: { lonMin: number; latMax: number; scale: number; cosLat: number };
  departments: Array<{
    name: string;            // nombre del catálogo («Bogotá D. C.»)
    region: RegionSlug;
    polygons: number[][][];  // anillos [x1, y1, x2, y2, …]; el primero de cada polígono es el exterior
    holes: number[][][];     // agujeros por polígono (vacío si no hay)
  }>;
};
```

## Sitios (`apps/web/public/geo/sitios.geojson`, generado)

RFC 7946 `FeatureCollection` con 30 `Point` en `[longitud, latitud]` y propiedades `slug`, `region`,
`department`, `municipality`, `kind`, `name_es` y `name_en`.

## Sitio en el mapa (props de la página)

```ts
type MapSite = {
  slug: string;
  name: string;
  place: string;      // «Salento, Quindío»
  region: RegionSlug;
  regionName: string;
  x: number;          // posición proyectada, en las unidades del mapa
  y: number;
};
```

## Vista del mapa (ViewModel)

`'2d' → 'loading' → '3d'`; desde `'loading'` también `'unsupported'` (sin WebGL) o `'error'`
(falla la carga o se pierde el contexto); «Ver en 2D» siempre vuelve a `'2d'`.

## URL

| Parámetro | Valores | Historial |
|---|---|---|
| `region` | `caribe`, `andina`, `pacifica`, `orinoquia`, `amazonia`, `insular` | agrega |
| `q` | texto, 60 caracteres como máximo | reemplaza |
| `sitio` | slug de un sitio visible con los filtros | reemplaza |
