# Tasks: Cómo está hecho

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/api.md](contracts/api.md)

## Phase 1: Rutas del build (US2)

- [X] T001 Pruebas primero: `server/route-modes/routeModes.test.ts` (estática, ISR, dinámica, interceptada,
  manejador, JS inicial, rutas internas fuera, orden)
- [X] T002 `server/route-modes/routeModes.ts`: lectura de los manifiestos y clasificación pura
- [X] T003 Ruta `app/api/rutas/route.ts` con su prueba (200 con caché de CDN, 503 sin manifiestos)

## Phase 2: RUM en el servidor (US4)

- [X] T004 Pruebas primero: `domain/web-vitals.test.ts` (umbrales y calificación)
- [X] T005 Pruebas primero: `server/rum/rum.test.ts` (esquema, plantilla de ruta desde el build, línea EMF)
  y `server/rum/throttle.test.ts` (cubeta de fichas)
- [X] T006 `domain/web-vitals.ts`, `server/rum/rum.ts` y `server/rum/throttle.ts`
- [X] T007 Ruta `app/api/rum/route.ts` con su prueba (204, 400, 403, 413, 429 y la línea EMF)

## Phase 3: Cliente (US3, US4)

- [X] T008 Pruebas primero: `features/web-vitals/model/{vitalsStore,rumQueue}.test.ts` (navegaciones,
  último valor, límite de 10; cola sin repetidos, agrupada por navegación, hasta 10, privacidad)
- [X] T009 `model/vitalsStore.ts` y `model/rumQueue.ts`
- [X] T010 Pruebas primero: ViewModels `useWebVitalsReporter` (registra, envía al ocultarse, respaldo con
  `fetch`) y `useLiveVitalsViewModel` (pendientes, calificación, página)
- [X] T011 ViewModels y `model/routeModesQuery.ts` + `viewmodel/useRouteModesViewModel.ts` con prueba

## Phase 4: Vista y página (US1, US2, US3, US5)

- [X] T012 `WebVitalsReporter` en el layout, `LiveVitals` y `RouteModesTable`
- [X] T013 `ArchitectureDiagram` y `DevToolsLabs` (servidor, `<details>`)
- [X] T014 Página `app/[locale]/como-esta-hecho/page.tsx`, enlace en el pie y mensajes en español e inglés

## Phase 5: Plataforma y verificación

- [X] T015 `infra/live/rum.tf`: tablero de CloudWatch (p75, muestras y p75 por ruta)
- [X] T016 `build-web.sh` copia `route-bundle-stats.json`; prueba de humo: página, API de rutas y rechazos
  del RUM
- [X] T017 E2E `e2e/como-esta-hecho.spec.ts` (pie → página, diagrama con teclado, tabla, panel, beacon al
  ocultarse, API de rutas caída, inglés, axe)
- [X] T018 Lighthouse local en español e inglés, evidencia y quickstart
- [ ] T040 Tras publicar: quickstart §2 y §3 y SC-001 a SC-006 en producción (evidencia del 2026-12-01;
  falta CloudWatch, SC-004 y SC-005)

## Phase 6: Paquete de Lambda (despliegue #49)

- [X] T019 Mensajes del cliente por página: `i18n/clientMessages.ts` con la guardia en su prueba,
  `FullMessagesLayout` en `como-esta-hecho`, `recomendador`, `cuenta` y `mi-viaje`, y proveedor propio en
  la portada (research D-10, ADR 0014)
- [X] T020 `build-web.sh`: copia el contenido de `public` (sin anidar ni fotos) y falla si el paquete pasa
  de 250 MiB descomprimido (llegó con el PR #33)

## Dependencies

- T001 → T002 → T003. T004 → T005 → T006 → T007. T008 → T009 → T010 → T011 → T012.
- T013 y T014 después de T012. T015 se aplica antes de aprobar el despliegue.
- T020 antes de volver a publicar; T019 baja el paquete en el despliegue siguiente; T040 al final, con los
  dos publicados.
