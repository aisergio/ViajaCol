# Tasks: Mapa 3D de sitios

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md)

## Phase 1: Datos del mapa (US4)

- [X] T001 Pruebas primero: `features/site-map/model/projection.test.ts` (proyección, Douglas-Peucker) y
  `mapData.test.ts` (33 departamentos con región, Valle, Cauca y Nariño en Pacífica, el GeoJSON igual al
  catálogo y a las coordenadas del clima)
- [X] T002 `model/projection.ts` y `scripts/geo/build-map.ts`; generar `departamentos.json` y
  `public/geo/sitios.geojson`

## Phase 2: Modelo (US1, US2)

- [X] T003 Pruebas primero: `model/siteMap.test.ts` (sitios del mapa, marcadores atenuados y elegido,
  enlaces con filtros, colores por región)
- [X] T004 `model/siteMap.ts`

## Phase 3: ViewModel (US1, US2, US3)

- [X] T005 Pruebas primero: `viewmodel/useSiteMapViewModel.test.ts` (filtros, selección, selección que
  se cae con un filtro, enlaces, estados de la vista con y sin WebGL)
- [X] T006 `viewmodel/useSiteMapViewModel.ts`

## Phase 4: Vista 2D y página (US1, US2)

- [X] T007 `view/MapPoster.tsx` (departamentos en el servidor), `view/PinsLayer.tsx`, `view/SiteList.tsx`,
  `view/SiteMapLayout.tsx` y `view/SiteMapSection.tsx` (filtros, marcadores, lista, respaldo estático)
- [X] T008 Página `app/[locale]/mapa/page.tsx`, mensajes en español e inglés, alias del menú, «Ver en el
  mapa» en Sitios y Natural Earth en Créditos

## Phase 5: Vista 3D (US3)

- [X] T009 `view/SiteMap3D.tsx` con React Three Fiber (departamentos extruidos, marcadores, órbita con
  límites, clics) cargado con `next/dynamic` solo al pulsar «Ver en 3D»

## Phase 6: Verificación

- [X] T010 E2E `e2e/mapa.spec.ts`: 2D sin three, selección, filtros con Sitios, 3D con SwiftShader, axe
  en 2D y 3D, inglés
- [X] T011 Prueba de humo: la página y el GeoJSON
- [X] T012 Lighthouse local de `/sitios` y `/mapa` en los dos idiomas, peso del fragmento 3D, ADR y
  evidencia
- [X] T040 Tras publicar (despliegue #59, versión 16): quickstart §2 y §3, SC-002 a SC-005 y Lighthouse
  público en producción. Lighthouse público queda por debajo de 90 con la PC cargada; en la tanda pareada,
  `/sitios` y `/mapa` miden igual o mejor que una ficha que la 008 no toca (ver la evidencia).

## Dependencies

- T001 → T002 → T003 → T004 → T005 → T006 → T007 → T008 → T009. T010 a T012 después de T009.
