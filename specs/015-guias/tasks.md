# Tasks: Zona de guías

**Input**: Design documents from `specs/015-guias/` (plan.md, spec.md, research.md, data-model.md,
contracts/, quickstart.md)

**Tests**: la constitución (III) pide pruebas primero en la lógica y una prueba E2E con axe por criterio de
aceptación: las tareas de prueba van antes de su implementación.

**Operativas**: las tareas marcadas «(operativa)» tocan producción y esperan el OK o la aprobación del
usuario (fusionar, aplicar Terraform, aprobar una publicación o una restauración). Nunca se aprueban solas.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: se puede hacer en paralelo (archivos distintos, sin dependencias pendientes)
- **[Story]**: historia de usuario de la tarea (US1…US6)

## Path Conventions

Monorepo: la zona nueva en `apps/guias/`, paquetes en `packages/`, infraestructura en `infra/live/`,
pipeline en `scripts/deploy/` y `.github/workflows/`, E2E del sitio compuesto en `apps/web/e2e/`.

---

## Phase 1: Setup (esqueleto de la zona)

**Purpose**: la app nueva copiada del esqueleto de eventos y su entrada en el mapa (research D-01, D-02).

- [X] T001 Agregar la zona `guias` a `packages/contracts/zones.json` según data-model.md (ZoneSpec `guias`: owner, assetPrefix, pages, api, devPort) y actualizar su `$comment`
- [X] T002 Crear `apps/guias/package.json` (`@viajacol/guias`, scripts dev/start en el puerto 3103, mismas dependencias que eventos sin `@aws-sdk/*`) y refrescar `package-lock.json` con `npm install`
- [X] T003 [P] Crear la configuración de la app: `apps/guias/next.config.ts` (ZONE `guias`, assetPrefix `/ViajaCol/guias-static`, sin `expireTime`), `tsconfig.json`, `postcss.config.mjs`, `next-env.d.ts`, `vitest.config.ts` (cobertura de `features/**/model/**` y `features/trips-http/**`), `vitest.setup.ts`, `tests/server-only-stub.ts`, `src/global.d.ts`, `src/styles/globals.css`, `src/lib/image-loader.ts` y `src/app/icon.svg`
- [X] T004 [P] Crear `apps/guias/src/proxy.ts` (matcher que excluye `guias-static`), `apps/guias/src/i18n/request.ts` (fusiona `apps/guias/messages/{es,en}.json` bajo `guides`) y los dos archivos de mensajes (research D-05)
- [X] T005 Crear las rutas base en `apps/guias/src/app/`: `layout.tsx`, `not-found.tsx`, `[locale]/layout.tsx` (shell, sin slot `@modal`), `[locale]/not-found.tsx`, `[locale]/error.tsx` y `[locale]/[...rest]/page.tsx`
- [X] T006 Crear las rutas de operación según contracts/zona-guias.md: `apps/guias/src/app/api/guias/health/route.ts` (con `route.test.ts` primero), `apps/guias/src/app/api/guias/rum/route.ts` y `apps/guias/src/app/api/guias/rutas/route.ts`

**Checkpoint**: `npm run build -w @viajacol/guias` compila y `/ViajaCol/api/guias/health` responde en local.

---

## Phase 2: Foundational (la plataforma reconoce la tercera zona)

**Purpose**: contrato del mapa, scripts de la raíz y pipeline. Bloquea el lanzamiento (US3) y las E2E.

- [X] T007 [P] Escribir primero las pruebas de la zona en `packages/contracts/src/zones.test.ts`: `ZONE_NAMES` con las tres zonas, `isZoneName('guias')`, `zoneForPath` de páginas ES/EN, recursos `/guias-static` y `/api/guias`, cuatro patrones de CloudFront, invalidación, rutas de operación y precarga de guías (research D-02)
- [X] T008 Agregar a `packages/contracts/src/zones-scripts.test.ts` la paridad de las rutas de guías con `scripts/lib/zones.mjs`, la clave de S3 de sus recursos y la guarda de orden: `infra/live/cdn.tf` declara los comportamientos de recursos de las zonas antes que sus rutas (research D-02)
- [X] T009 [P] Actualizar `packages/contracts/src/rum.test.ts` (la zona `guias` es válida, una desconocida no) y `scripts/deploy/changed-zones.test.mjs` (`--zone guias` válido; un cambio solo en `apps/guias` publica `["guias"]`)
- [X] T010 [P] Incluir la tercera app en `package.json` (`build:zones`, `typecheck`), `eslint.config.mjs` (`rootDir`) y `scripts/dev/coverage-summary.mjs`
- [X] T011 [P] Agregar `guias` a las opciones del despliegue manual en `.github/workflows/deploy.yml`
- [X] T012 Agregar `smoke_guias` a `scripts/deploy/smoke.sh` según contracts/zona-guias.md (prueba de humo), recorriendo las 14 páginas (SC-001), y su rama en el `case`
- [X] T013 [P] Agregar un caso de guías a `scripts/dev/zone-router.test.mjs` (página, recursos y API de guías van al puerto 3103)

**Checkpoint**: `npm run test -w @viajacol/contracts` y `npm run test:scripts` en verde.

---

## Phase 3: User Story 1 - Planear un viaje con la guía de una región (Priority: P1) 🎯 MVP

**Goal**: índice y seis guías ES/EN con sus cuatro secciones y «Lo mejor de la región».

**Independent Test**: `/ViajaCol/guias` muestra seis guías; `/ViajaCol/guias/pacifica` muestra las cuatro
secciones y lo mejor de la región con enlaces de documento completo; `/en/guias` en inglés; Insular sin
fiestas; región inexistente 404.

### Tests for User Story 1 ⚠️

- [X] T014 [P] [US1] Escribir `apps/guias/src/features/guides/model/schema.test.ts` con los límites de data-model.md (GuideText.intro, GuideText.whenToGo, GuideText.gettingThere, GuideText.tips; Guide.region, Guide.es, Guide.en, Guide.highlights.sitios, Guide.highlights.platos, Guide.highlights.experiencias, Guide.highlights.fiestas)
- [X] T015 [P] [US1] Escribir `apps/guias/src/features/guides/model/guides.test.ts` con las reglas entre entidades de data-model.md y contracts/contenido-guias.md (seis guías en el orden de las regiones, referencias que existen y son de la región, sin repetidos, fiestas cuando la región las tiene) y la resolución de `getGuide`, `getGuideCards` y una región desconocida
- [X] T016 [P] [US1] Escribir `apps/guias/tests/messages.test.ts`: mismas claves en `messages/es.json` y `messages/en.json`

### Implementation for User Story 1

- [X] T017 [US1] Implementar el esquema Zod en `apps/guias/src/features/guides/model/schema.ts` con los campos de data-model.md: GuideText.intro, GuideText.whenToGo, GuideText.gettingThere, GuideText.tips, Guide.region, Guide.es, Guide.en, Guide.highlights.sitios, Guide.highlights.platos, Guide.highlights.experiencias y Guide.highlights.fiestas (además, los dos idiomas con la misma cantidad de consejos, contracts/contenido-guias.md)
- [X] T018 [US1] Redactar las seis guías ES/EN y sus referencias en `apps/guias/src/content/guides.ts` según contracts/contenido-guias.md (Guide.highlights por categoría)
- [X] T019 [US1] Implementar `getGuide`, `getGuideCards`, `getGuideRegions` y el mapeo de categoría a `DraftKind` en `apps/guias/src/features/guides/model/guides.ts` (data-model.md: ResolvedGuide)
- [X] T020 [US1] Crear las vistas `apps/guias/src/features/guides/view/GuideIndex.tsx`, `GuideArticle.tsx` (con el enlace de documento completo al perfil `/regiones/{región}`, FR-005) y `GuideHighlights.tsx` (CatalogCard y AddToTripButton compacto, research D-06)
- [X] T021 [US1] Crear las páginas `apps/guias/src/app/[locale]/guias/page.tsx` y `apps/guias/src/app/[locale]/guias/[region]/page.tsx` (`generateStaticParams` sin `dynamicParams = false`, para que el 404 lleve el shell; `generateMetadata` con alternates ES/EN)
- [X] T022 [US1] Activar «Guías» en el shell: `packages/shell/src/features/navigation/model/sections.ts` (`active`), enlace en `packages/shell/src/components/layout/SiteFooter.tsx`, textos del pie en `packages/i18n/messages/{es,en}.json` y sus pruebas (`sections.test.ts`, `useNavigationViewModel.test.ts`)
- [X] T023 [US1] E2E en `apps/web/e2e/guias.spec.ts` (índice, secciones, enlace de documento completo a una ficha de web, inglés, Insular sin fiestas, 404, axe) y actualizar `apps/web/e2e/navegacion.spec.ts` (Guías es un enlace y queda marcado en las páginas de guías)

**Checkpoint**: US1 funciona detrás del enrutador local.

---

## Phase 4: User Story 2 - Agregar a «Mi viaje» desde una guía (Priority: P1)

**Goal**: el diálogo compartido funciona desde guías con el contrato `mi-viaje` v1.

**Independent Test**: sin sesión, agregar un sitio desde `/guias/caribe` y verlo en el borrador de
`/mi-viaje`.

- [X] T024 [P] [US2] Escribir primero `apps/guias/src/features/trips-http/httpTripActions.test.ts` y `apps/guias/tests/contracts.test.ts` (consume `mi-viaje` v1, research D-07)
- [X] T025 [US2] Implementar `apps/guias/src/features/trips-http/httpTripActions.ts` y `HttpTripActionsProvider.tsx`, y montarlo en `apps/guias/src/app/[locale]/layout.tsx`
- [X] T026 [US2] E2E en `apps/web/e2e/guias.spec.ts`: sin sesión, «Agregar a Mi viaje» desde una guía deja el elemento en el borrador de `/mi-viaje`; con sesión (interfaz de viajes simulada en la prueba), el diálogo lista los viajes y envía el elemento; con la sesión vencida (401 al confirmar), el elemento va al borrador con aviso

**Checkpoint**: US1 y US2 en verde.

---

## Phase 5: User Story 3 - Un equipo nuevo publica su zona sin tocar las otras (Priority: P1)

**Goal**: lanzamiento en una sola ejecución, demo de despliegue independiente y restauración (research D-08,
D-10, D-11).

**Independent Test**: tras el lanzamiento, un cambio solo en `apps/guias` publica solo guías; restaurar
tarda menos de 1 minuto y web y eventos conservan su versión.

- [X] T027 [US3] Cambiar `routed_zones` a `["eventos", "guias"]` en `infra/live/variables.tf` (descripción con la decisión de la 015) y pasar `terraform fmt` y `terraform validate`
- [X] T028 [US3] (operativa) Con el OK del usuario, fusionar el PR de la 015; la ejecución automática calcula `["web","eventos","guias"]`, compila los tres paquetes y espera la aprobación
- [X] T029 [US3] (operativa) Con el OK del usuario y su sesión de AWS, plan guardado con `-target` y apply (quickstart §3); comprobar el 503 del marcador de posición en `/ViajaCol/guias`
- [X] T030 [US3] (operativa) El usuario aprueba la ejecución; comprobar las tres pruebas de humo y los tres `/health` con el commit del PR
- [X] T031 [US3] En la rama `015-guia-destacada`, agregar el aviso «Guía destacada» al índice (`apps/guias/src/features/guides/view/GuideIndex.tsx`, `apps/guias/src/content/guides.ts`, `apps/guias/messages/{es,en}.json`) con su prueba en `apps/guias` (no en `apps/web/e2e`: un archivo de `apps/web` haría publicar web), y abrir el PR (solo cambia `apps/guias`)
- [X] T032 [US3] (operativa) Con el OK del usuario, fusionar el PR del aviso; tras su aprobación se publica solo guías (v2) y `/api/health` y `/api/eventos/health` informan el mismo commit que antes
- [X] T033 [US3] (operativa) Restaurar guías sin versión (→ v1) midiendo tiempos desde la aprobación y volver con `version=2`; comprobar que web y eventos no cambian

**Checkpoint**: SC-003 y SC-004 medidos en producción.

---

## Phase 6: User Story 4 - Incorporar una zona con una entrada en el mapa (Priority: P2)

**Goal**: proceso repetible y verificable para sumar equipos.

**Independent Test**: cada paso de la guía de incorporación tiene la evidencia de guías; un solape en el
mapa hace fallar las pruebas.

- [X] T034 [P] [US4] Escribir `docs/guias/agregar-una-zona.md`: pasos (mapa, app, infraestructura, pipeline, RUM, pruebas, lanzamiento, restauración), lista de verificación con la evidencia de guías y las mejoras para una cuarta zona (generador, paquete `trips-http`)
- [X] T035 [US4] Comprobar SC-008 (`git diff --stat origin/main -- apps/web/src apps/eventos/src ':(exclude)*.test.*'` vacío en la rama; las pruebas de web que simulan las zonas sí cambian) y el mínimo privilegio de FR-006 y FR-009 (la app no depende de `@aws-sdk/*` ni de la API de fiestas, y `zone_environment` en `infra/live/zones.tf` no tiene entrada para guías); dejar el resultado en `specs/015-guias/evidencia.md`

---

## Phase 7: User Story 5 - Observar la zona de guías (Priority: P2)

**Goal**: RUM con `Zone=guias` en el tablero, cabecera y recursos propios visibles en DevTools.

**Independent Test**: una visita a una guía aparece como `guias` en el tablero; DevTools muestra la
cabecera y el prefijo.

- [X] T036 [P] [US5] E2E en `apps/web/e2e/zonas.spec.ts`: el documento de una guía trae `x-viajacol-zone: guias`, sus scripts salen de `/ViajaCol/guias-static/` y la ruta RUM `/ViajaCol/api/guias/rum` es de su zona y rechaza un envío inválido (el reportero no envía bajo Playwright, `navigator.webdriver`)
- [X] T037 [US5] (operativa, tras el lanzamiento) Visitar una guía en producción y comprobar las métricas `Zone=guias` en el tablero en menos de 5 minutos (SC-006); registrar en `specs/015-guias/evidencia.md`

---

## Phase 8: User Story 6 - «Cómo está hecho» muestra la tercera zona (Priority: P3)

**Goal**: la página describe las tres zonas y su tabla incluye las rutas de guías.

**Independent Test**: `/como-esta-hecho` muestra `/[locale]/guias/[region]` como estática de `guias`.

- [X] T038 [US6] Actualizar los textos de «Cómo está hecho» con tres zonas en `packages/i18n/messages/es.json` y `en.json` (nodo de zonas, DevTools, función y la introducción de la tabla con `/api/guias/rutas`)
- [X] T039 [US6] E2E en `apps/web/e2e/como-esta-hecho.spec.ts`: la tabla trae las rutas de guías con su zona y su modo

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T040 [P] Agregar `/ViajaCol/guias` y `/ViajaCol/guias/pacifica` a `apps/web/lighthouserc.json`
- [X] T041 [P] Documentar la tercera zona: sección «Tercera zona: guías» en `docs/adr/0015-microfrontends-por-zonas-en-el-borde.md` (con la desviación del lanzamiento y la estimación de costo mensual con tres zonas, SC-007), `docs/aprendizaje/microfrontends-por-zonas.md`, `docs/devtools/laboratorio-11-microfrontends.md` y la línea de guías en `CLAUDE.md`
- [X] T042 Validación local completa: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run test:coverage`, `npm run test:scripts`, `node scripts/dev/package-exports.mjs --check`, `npm run build:zones` y `npm run e2e`
- [X] T043 Escribir `specs/015-guias/evidencia.md` con el lanzamiento, las 14 páginas en producción (SC-001), la demo, la restauración, SC-006, SC-007 y SC-008, y abrir su PR

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (1)**: sin dependencias.
- **Foundational (2)**: depende de T001; bloquea las E2E (el enrutador y los scripts deben conocer guías) y
  el lanzamiento.
- **US1 (3)** depende de Setup y Foundational. **US2 (4)** depende de T005 y T020 (el botón vive en las
  tarjetas). **US6 (8)** depende de T006 (rutas del build).
- **US3 (5)**: T027 en el PR; T028–T030 después de que el PR esté listo (todas las historias y el pulido en
  verde); T031–T033 después del lanzamiento.
- **US4, US5**: documentación y comprobaciones que pueden avanzar en paralelo; T037 después de T030.
- **Polish (9)**: T040–T042 antes de abrir el PR; T043 al final.

### User Story Dependencies

- US1 es el MVP. US2 se apoya en las tarjetas de US1. US3 necesita US1 y US2 publicadas. US4, US5 y US6 son
  independientes entre sí.

### Within Each User Story

- Pruebas primero (deben fallar), luego esquema, modelo, vistas, páginas e integración.

### Parallel Opportunities

- T003 y T004; T007, T009, T010, T011 y T013; T014, T015 y T016; T034, T036, T040 y T041.

---

## Parallel Example: User Story 1

```text
T014 schema.test.ts · T015 guides.test.ts · T016 messages.test.ts   (juntas, antes del código)
T017 schema.ts → T018 guides.ts (contenido) → T019 guides.ts (modelo) → T020 vistas → T021 páginas
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Setup y Foundational.
2. US1 completa con sus E2E: las guías se ven y se navegan en local.

### Incremental Delivery

1. US1 + US2 + US6 + pulido → un solo PR (la zona entra completa a producción).
2. Lanzamiento en una sola ejecución (US3, T028–T030).
3. Demo de despliegue independiente y restauración (US3, T031–T033).
4. Evidencia (T043).

### Parallel Team Strategy

En el proyecto real, el equipo de guías haría Setup y US1–US2 en su app, y plataforma revisaría el mapa, el
pipeline y la infraestructura (Foundational, T027). Aquí lo hace una sola persona en ese orden.

## Notes

- Cada tarea se marca `[X]` al terminarla; commits por fase en la rama `015-guias`.
- Las tareas operativas registran en `evidencia.md` la hora, la ejecución y el resultado.

---

## Phase 10: Convergence

- [X] T044 Justificar en `specs/015-guias/research.md` (D-06) la corrección de `packages/shell/src/components/ZoneLink.tsx`, que deja de pasar `transitionTypes` al `<a>` entre zonas porque las tarjetas destacadas de guías enlazan a fichas de otras zonas, per plan: D-06 (unrequested)
