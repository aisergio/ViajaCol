# Tasks: Recomendador con clima

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/api.md](contracts/api.md)

## Phase 1: Clima (US3)

- [X] T001 Pruebas primero: `server/recommender/climate.test.ts` (pronóstico, clima típico de un mes por
  año, lugares sin datos, falla de Open-Meteo)
- [X] T002 `server/recommender/climate.ts` con los ayudantes de `server/trips/weather.ts` (caché, límite de
  3 s, varias coordenadas por consulta)
- [X] T003 Ruta `app/api/clima/[desde]/[dias]/route.ts`: validación, `Cache-Control` por modo, 503 sin caché

## Phase 2: Modelo (US1)

- [X] T004 Pruebas primero: `features/recommender/model/recommend.test.ts` (pisos térmicos, conteos por
  clima, puntaje, días → regiones, fiestas en las fechas, empates estables, sin clima)
- [X] T005 `model/recommend.ts` y `model/climateQuery.ts`

## Phase 3: ViewModel (US1, US2)

- [X] T006 Pruebas primero: `viewmodel/useRecommenderViewModel.test.ts` (pasos, validación, conserva lo
  elegido al volver, sugerencias con y sin clima)
- [X] T007 `viewmodel/useRecommenderViewModel.ts` con `useReducer`, `climateQuery` y `editionsQuery`

## Phase 4: Vista y página (US1, US2, US4)

- [X] T008 `view/Recommender.tsx` (pasos, foco al título, anuncio) y `view/RecommenderResults.tsx`
  («Agregar a Mi viaje» y «Crear viaje con estas fechas»)
- [X] T009 Página `app/[locale]/recomendador/page.tsx` y mensajes en español e inglés
- [X] T010 Menú principal (sección `recomendador`) y enlace en «Mi viaje» vacío

## Phase 5: Verificación

- [X] T011 E2E `e2e/recomendador.spec.ts` con la API del clima simulada (camino completo, API caída, axe)
- [X] T012 Prueba de humo: la página y la API del clima
- [X] T013 Lighthouse local, evidencia y quickstart
- [ ] T040 Tras publicar: quickstart §2 y §3 y SC-002 a SC-005 en producción
- [X] T041 Hallazgo de T040: la lluvia de cada región sale de todos sus lugares, no del primero, y los
  empates se rompen por el identificador para que el idioma no cambie qué se sugiere

## Dependencies

- T001 → T002 → T003. T004 → T005 → T006 → T007 → T008. T009 y T010 después de T008.
