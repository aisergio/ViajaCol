---
description: "Lista de tareas de la spec 005-calendario-fiestas"
---

# Tasks: Calendario de fiestas

**Input**: Design documents from `/specs/005-calendario-fiestas/`

**Tests**:
- Pruebas primero en el dominio de ediciones, el modelo del calendario y de la cuenta regresiva, los
  ViewModels, el caso de uso, el adaptador, el Route Handler y la semilla (Vitest, cobertura ≥ 80 %).
- `apps/web/e2e/calendario.spec.ts` con la API interceptada y axe, en ES y EN.

## Phase 1: Setup

- [X] T001 Dependencia `@tanstack/react-query` 5.108.4 en `apps/web`, con versión exacta
- [X] T002 Infraestructura en `infra/live/events.tf`: tabla `viajacol-events`, filas desde
  `seeds/festival-editions.json`, política `events` (`Scan`, `Query`) y salida; `EVENTS_TABLE` en
  `web.tf`
- [X] T003 Wireframe del calendario en `docs/wireframes/calendario.md`

## Phase 2: Foundational

- [X] T004 [P] `domain/festival-edition.ts`: esquema Zod, cruce con un viaje, próxima edición y
  cobertura, con pruebas primero
- [X] T005 [P] Prueba de la semilla: esquema, slugs del catálogo, una edición futura por fiesta, fuentes
  `https` y `rule` solo en las estimadas
- [X] T006 [P] Puerto `FestivalEditionsRepository` y caso de uso `listEditions` en
  `server/application/festivals`, con pruebas primero
- [X] T007 [P] Adaptador `dynamodb/festival-editions-repository.ts` (`Scan` paginado) y
  `server/festival-services.ts` con `EVENTS_TABLE` aparte de la configuración de la cuenta
- [X] T008 `app/api/fiestas/route.ts`: 200 con caché de CDN y 503 sin caché, con pruebas
- [X] T009 [P] Textos del calendario y de la cuenta regresiva en `packages/i18n` (ES y EN)
- [X] T010 [P] `components/providers/QueryProvider.tsx` y la consulta `festival-editions` con
  validación

## Phase 3: User Story 1 y 2 - Calendario y filtros (P1)

- [X] T011 [US1] `features/festival-calendar/model/calendar.ts`: ventana de doce meses en hora de
  Colombia, agrupación por mes y meses sin datos, con pruebas primero
- [X] T012 [US2] Filtros (`mes`, `region`, `unesco`) con nuqs y saneamiento, con pruebas primero
- [X] T013 [US1] `useFestivalCalendarViewModel` (pruebas primero) y las vistas: filtros, meses,
  tarjetas, cargando, error con reintento y aviso sin JavaScript
- [X] T014 [US1] `app/[locale]/calendario/page.tsx` estática, enlaces desde la lista de fiestas y la
  navegación

## Phase 4: User Story 3 - Cuenta regresiva (P2)

- [X] T015 [US3] `features/festival-countdown/model/countdown.ts` (pruebas primero) y `useNow`
- [X] T016 [US3] Cuenta regresiva de la próxima fiesta en el calendario y de la próxima edición en la
  ficha, con la línea reservada

## Phase 5: User Story 4 - Agregar a «Mi viaje» desde el calendario (P2)

- [X] T017 [US4] `addCatalogItem` y `addFromCatalog` con día opcional; `agregarAlViaje` lo valida;
  pruebas primero
- [X] T018 [US4] `AddToTripButton` con la ventana de la edición; el diálogo propone los viajes que se
  cruzan y el día; pruebas del ViewModel

## Phase 6: User Story 5 - Fiestas exactas en el viaje (P3)

- [X] T019 [US5] `festivalsForTrip` con las ediciones, caché de una hora y vuelta a los meses; pruebas

## Phase 7: Polish

- [X] T020 Ajuste del catálogo: el Currulao suma octubre (research D-10)
- [X] T021 `e2e/calendario.spec.ts`: meses, filtros en la URL y «atrás», cuenta regresiva con reloj
  fijo, error y reintento, ES y EN con axe
- [X] T022 Prueba de humo: `/api/fiestas` con ediciones y caché, `/calendario` y `/en/calendario`
- [X] T023 ADR 0010 (estado remoto con TanStack Query y caché de CDN) y evidencia
- [X] T024 Revisión de coherencia entre spec, plan, contratos y tareas

## Phase 8: Rendimiento del calendario (SC-002, research D-11)

Lighthouse en producción dio 64 en español y 82 en inglés (evidencia, T040).

- [X] T025 Pruebas primero: `loadCalendarEditions` (tabla, semilla y aviso), ViewModel con datos
  hidratados y refresco fallido, ViewModel de los filtros, igualdad de filtros y fechas sin espacios
  finos
- [X] T026 La página con ISR de una hora (`revalidate`, `expireTime`), la consulta sembrada en el
  servidor con `HydrationBoundary` y la semilla de Terraform como respaldo
- [X] T027 Los controles en su propio `<Suspense>` y el resto del calendario dibujado en el servidor;
  la cuenta regresiva se escribe al montar
- [X] T028 `lib/dates` con espacios normales: el ICU de Node usa espacios finos en los rangos en inglés
  y React fallaba al hidratar (#418)
- [X] T029 E2E (HTML del servidor con `s-maxage=3600`, sin JavaScript, API caída), prueba de humo,
  research D-11, ADR 0010, plan y quickstart §4
- [ ] T040 Tras publicar: verificación del quickstart §4 y SC-002 a SC-006
  - Versión 12: recorrido y Lighthouse hechos (evidencia). Faltan el paso 5 del quickstart, que hace el
    responsable con su cuenta, y decidir qué hacer con el puntaje de SC-002 (mediana de 89 y 86).

## Dependencies

- T001 y T002 primero. T002 se aplica antes de aprobar el despliegue del PR.
- T004 antes de T005, T006, T011, T015, T017 y T019.
- T006 → T007 → T008. T010 antes de T013 y T016.
- US1 y US2 son el MVP; US3 y US4 requieren la consulta (T010); US5 requiere T006 y T007.
- T025 antes de T026 a T028; T040 se repite después de publicar la Phase 8.
