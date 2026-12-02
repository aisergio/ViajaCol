# Tasks: Portada personalizada

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/api.md](contracts/api.md)

## Phase 1: Próximo viaje en el servidor (US1)

- [X] T001 Pruebas primero: `pickNextTrip()` y `summarizeTrip()` en `domain/trip.test.ts` (terminados,
  en curso, empates estables, conteo por categoría) y `nextTripSummary()` en
  `server/application/trips/use-cases.test.ts` (solo los viajes del dueño)
- [X] T002 `domain/trip.ts` y `server/application/trips/use-cases.ts`
- [X] T003 Pruebas primero: `app/api/mi-viaje/proximo/route.test.ts` (200 con resumen, `trip: null`,
  401 con indicador borrado, 503, siempre `private, no-store`)
- [X] T004 Ruta `app/api/mi-viaje/proximo/route.ts`

## Phase 2: Modelo del cliente (US1–US4)

- [X] T005 Pruebas primero: `features/personal-home/model/*.test.ts` (`festivalsInDates` con cruce,
  orden, una edición por fiesta, tope de cuatro, `none` y `beyond`; `readHomeMode`; `newsSince` y el
  store de novedades con `localStorage` bloqueado; `nextTripQuery` con 200, 401 y 503)
- [X] T006 `model/{festivalsInDates,homeMode,newsSeen,nextTripQuery}.ts`

## Phase 3: ViewModels (US1–US4)

- [X] T007 Pruebas primero: `viewmodel/usePersonalHomeViewModel.test.ts` (sesión con viaje, sin
  viajes, 401 → borrador, error, borrador, fiestas cargando, lista y errores) y
  `viewmodel/useNewsViewModel.test.ts`
- [X] T008 `viewmodel/usePersonalHomeViewModel.ts` y `viewmodel/useNewsViewModel.ts`

## Phase 4: Vistas y portada (US1–US4)

- [X] T009 `view/PersonalHome.tsx` (puerta con `useSyncExternalStore` + `React.lazy`),
  `view/PersonalSections.tsx`, `view/PersonalCard.tsx`, `view/TripCard.tsx`, `view/FestivalsCard.tsx` y
  `view/PersonalInvites.tsx`
- [X] T010 `view/NewsMarks.tsx` (`NewsBadge` y `NewsNotice`) y la prop `badge` de `CatalogCard`/`CatalogGrid`
- [X] T011 Portada `app/[locale]/page.tsx` y mensajes `home.personal.*` y `home.news.*` en ES y EN

## Phase 5: Verificación

- [X] T012 E2E `e2e/portada.spec.ts` con las API simuladas: anónimo sin peticiones (SC-003), borrador,
  sesión con viaje y fiestas (SC-005), sin viajes, API caída, novedades, inglés, HTML cacheable (SC-001)
  y axe en los tres estados (SC-004)
- [X] T013 Prueba de humo: la portada sigue cacheable y `/api/mi-viaje/proximo` responde 401 privada
- [X] T014 Lighthouse local de `/` y `/en` (SC-002), ADR 0012, evidencia y quickstart
- [X] T040 Tras publicar (despliegue #44, versión 15): prueba de humo con el paso nuevo, quickstart §2
  (portada en la caché de CloudFront, SC-001) y §3 (API privada) en producción, Lighthouse público y A/B
  local. Lighthouse público queda por debajo de 90 con la PC cargada; el A/B muestra que la 010 no lo
  empeora (ver la evidencia).
- [X] T041 Con la cuenta real del responsable: quickstart §4 (la franja con sesión, la cuenta regresiva y
  las fiestas en las fechas de su próximo viaje). Revisado el 2026-12-01: se ve bien (ver la evidencia).
- [ ] T042 Pedido del responsable (2026-12-01): la foto principal de la portada pasa a ser una foto propia
  del equipo, el Parador Turístico Sombrero Vueltiao (Santa Verónica, Juan de Acosta, Atlántico). Va en
  `packages/content/data/portada.json`, separada de la ficha del Valle de Cocora, con las mismas tres
  variantes WebP de ADR 0006 (`scripts/content/own-photo.ts`). El crédito no lleva fuente externa y la
  página de créditos la nombra aparte.

## Dependencies

- T001 → T002 → T003 → T004.
- T005 → T006 → T007 → T008 → T009 y T010 → T011 → T012.
- T013 y T014 al final.
