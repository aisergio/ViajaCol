---
description: "Tareas de la spec 014: microfrontends por zonas"
---

# Tasks: Microfrontends por zonas

**Input**: documentos de diseño en `specs/014-microfrontends/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: la constitución (principio III) exige pruebas primero en ViewModels, stores, casos de uso,
rutas y contratos, y una prueba E2E con axe por criterio de aceptación. Las pruebas de cada fase se
escriben antes que su implementación.

**Organization**: el orden sigue la dependencia técnica:

1. contratos y paquetes (base sin cambio de comportamiento);
2. la zona eventos (US1);
3. la interfaz de viajes (US2);
4. la publicación por zona (US3);
5. la propiedad de los datos (US4);
6. la observabilidad (US5);
7. «Cómo está hecho» (US6);
8. el enrutador local y las pruebas E2E (US7);
9. la documentación.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: puede ir en paralelo (archivos distintos, sin dependencias pendientes)
- **[Story]**: historia de la spec a la que pertenece (US1…US7)

---

## Phase 1: Setup (estructura compartida)

**Purpose**: crear los paquetes y la app nueva vacíos, enlazados en el workspace.

- [X] T001 Crear `packages/contracts/` con `package.json` (`@viajacol/contracts`, exportaciones explícitas
  por módulo y `./zones.json`), `vitest.config.ts` y `zones.json` v1 según `contracts/zonas.md`
  (data-model.md: MapaDeZonas.version, MapaDeZonas.basePath, MapaDeZonas.defaultZone,
  MapaDeZonas.zones.owner, MapaDeZonas.zones.assetPrefix, MapaDeZonas.zones.pages, MapaDeZonas.zones.api,
  MapaDeZonas.zones.devPort).
- [X] T002 [P] Crear `packages/shell/` y `packages/catalog/` con `package.json` (peer dependencies de
  next, react, next-intl, nuqs, TanStack Query, Zustand y lucide-react), `vitest.config.ts` (jsdom, React,
  el stub de `server-only` y umbrales de cobertura del 80 % en `model/`, `viewmodel/`, `domain/` y
  `server/`) y `vitest.setup.ts`. En `packages/contracts`, el umbral cubre todo `src/`.
- [X] T003 [P] Crear `apps/eventos/` con:
  - `package.json` (`@viajacol/eventos`; dev y start en 3102);
  - `next.config.ts`: `basePath` `/ViajaCol`, `assetPrefix` `/ViajaCol/eventos-static`,
    `env.ZONE='eventos'` y `APP_VERSION`, cabecera `x-viajacol-zone` en todas las rutas,
    `transpilePackages`, el cargador de imágenes del shell, `inlineCss` e `isrFlushToDisk`;
  - `tsconfig.json`, `vitest.config.ts`, `postcss.config.mjs` y `src/styles/globals.css` con `@source`
    para `packages/{ui,shell,catalog}`.
- [X] T004 Ajustar la raíz:
  - scripts de `package.json`: `typecheck`, `test` y `test:coverage` en todos los workspaces;
    `build:zones`, `dev:zones` y `start:zones`;
  - `eslint.config.mjs`: `rootDir` de `apps/web/` y `apps/eventos/`;
  - correr `npm install` para enlazar los workspaces nuevos (`package-lock.json`).

---

## Phase 2: Foundational (contratos y extracción sin cambio de comportamiento)

**Purpose**: la zona web sigue igual, pero ya consume el shell, el catálogo y los contratos desde
paquetes. Bloquea todas las historias.

- [X] T005 [P] Escribir primero `packages/contracts/src/zones.test.ts`. Cubre:
  - validación del mapa (data-model.md: MapaDeZonas.zones.pages, MapaDeZonas.zones.api,
    MapaDeZonas.zones.assetPrefix, MapaDeZonas.zones.devPort, MapaDeZonas.defaultZone);
  - `zoneForPath` con español, inglés, API, prefijo de recursos, `/fiestasx` y rutas ajenas;
  - `cloudFrontPatterns`, `speculationRules(zone)` con las exclusiones e `invalidationPaths(zone)`.
- [X] T006 Implementar `packages/contracts/src/zones.ts`: tipos, `ZONES`, `zoneForPath`, `isCrossZone`,
  `cloudFrontPatterns`, `speculationRules`, `invalidationPaths`, `rumEndpoint` y `assetPrefixFor`.
  Hasta que pase T005.
- [X] T007 Mover `apps/web/src/domain/festival-edition.ts` y sus pruebas a
  `packages/contracts/src/fiestas.ts`, el contrato `fiestas` v1: esquema, helpers puros y
  `fetchEditions(basePath, signal)` validado. Reexportar desde la ruta vieja solo mientras dura la
  extracción.
- [X] T008 [P] Escribir pruebas y luego `packages/contracts/src/mi-viaje.ts` (data-model.md:
  TripSummary.tripId, TripSummary.name, TripSummary.startDate, TripSummary.endDate, TripSummary.count,
  AgregarElemento.locale, AgregarElemento.kind, AgregarElemento.slug, AgregarElemento.day y los errores
  v1). Incluye `CATALOG_KINDS`, que `apps/web/src/domain/trip.ts` pasa a reexportar.
- [X] T009 [P] Escribir pruebas y luego `packages/contracts/src/cuenta.ts` (`{ name }`) y
  `packages/contracts/src/rum.ts`: beacon v1 con `zone` opcional según `contracts/rum.md` (data-model.md:
  BeaconRum.zone), constantes de métricas y límites movidos de `domain/web-vitals.ts` y
  `server/rum/rum.ts`.
- [X] T010 Escribir el codemod `scripts/dev/extract-packages.mjs`:
  - mueve con `git mv` la lista de archivos del plan (shell y catálogo, con sus pruebas);
  - reescribe las importaciones: relativas dentro del paquete y `@viajacol/<paquete>/<módulo>` desde las
    apps;
  - genera el mapa `exports` de cada `package.json`;
  - informa las importaciones que siguen apuntando a código de una app.
- [X] T011 Correr el codemod y romper los acoplamientos que informa:
  - `DetailContent` recibe la cuenta regresiva como espacio (`extra`) en `packages/catalog/src/
    components/catalog/DetailContent.tsx`;
  - el diálogo obtiene sus acciones de `TripActionsProvider` en `packages/catalog/src/features/
    add-to-trip/TripActionsContext.tsx`; web lo provee con sus Server Actions en
    `apps/web/src/features/trip-actions/ServerTripActionsProvider.tsx`;
  - `CATEGORY_TO_KIND` y `dayDate` quedan en el catálogo o en los contratos;
  - `BASE_PATH` sale de `@viajacol/shell`.
- [X] T012 Ajustar `apps/web`:
  - `next.config.ts`: `transpilePackages`, `env.ZONE='web'` y la cabecera `x-viajacol-zone`;
  - `src/styles/globals.css`: `@source` del shell y del catálogo;
  - `vitest.config.ts` y `tsconfig.json`: las rutas nuevas.
- [X] T013 Punto de control: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build -w
  @viajacol/web` en verde, con la zona web todavía completa. Commit «refactor: extract shell, catalog and
  contracts packages».

**Checkpoint**: la base está lista; el sitio funciona igual que en la E2.

---

## Phase 3: User Story 1 - Recorrer el sitio sin notar la división (Priority: P1) 🎯 MVP

**Goal**: la zona eventos sirve fiestas y calendario con las mismas direcciones, el mismo shell, la misma
sesión y la precarga entre zonas.

**Independent Test**: con `npm run start:zones`, pulsar «Fiestas» en la portada y ver
`x-viajacol-zone: eventos`, la misma cabecera y «Fiestas» marcado; volver con «Sitios» y ver `web`.

### Tests for User Story 1

- [X] T014 [P] [US1] Escribir primero `packages/shell/src/components/ZoneLink.test.tsx`:
  - en la misma zona, enlace de next-intl;
  - en otra zona, `<a>` con `basePath` y `/en`;
  - `IntentLink` hacia otra zona, `<a>` sin precarga de Next.
- [X] T015 [P] [US1] Escribir primero `packages/shell/src/components/SpeculationRules.test.tsx`: el JSON de
  cada zona, `moderate` y las exclusiones de `/entrar`, `/salir`, `/cuenta` y `/mi-viaje`.
- [X] T016 [P] [US1] Escribir primero `apps/web/src/server/fiestas-client.test.ts`:
  - caché de una hora;
  - espera máxima de 3 s;
  - `null` si la API falla o la respuesta no cumple el contrato `fiestas` v1;
  - sin llamada cuando falta `FIESTAS_API_URL`.

### Implementation for User Story 1

- [X] T017 [US1] Implementar `ZoneLink` y `SpeculationRules`. Hacer que `IntentLink` sea consciente de la
  zona y usar `ZoneLink` en `MainNav`, `MobileNav`, `SiteFooter` y el buscador (`packages/shell/src/…`).
  Montar `SpeculationRules` en el layout de cada zona.
- [X] T018 [US1] Mover a `apps/eventos/src/` con `git mv`:
  - las páginas `[locale]/fiestas`, `[locale]/fiestas/[slug]`, `[locale]/calendario`,
    `[locale]/@modal/(.)fiestas/[slug]` y `api/fiestas`;
  - `features/festival-calendar` y `features/festival-countdown`;
  - el servidor de fiestas (`server/application/festivals`, `server/infrastructure/dynamodb/
    festival-editions-repository*`, `server/infrastructure/seed/festival-editions-seed-repository.ts` y
    `server/festival-services*`).
  Ajustar las importaciones al shell, al catálogo y a los contratos.
- [X] T019 [US1] Crear el armazón de eventos en `apps/eventos/src/`:
  - `app/layout.tsx`, `app/[locale]/layout.tsx` (shell, fuentes, `SpeculationRules` y
    `WebVitalsReporter`), `app/[locale]/@modal/default.tsx`, `app/[locale]/@modal/[...rest]/page.tsx`,
    `app/[locale]/[...rest]/page.tsx`, `not-found.tsx`, `error.tsx` y `app/icon.svg`;
  - `proxy.ts` (solo idioma), `i18n/request.ts` e `i18n/clientMessages` (desde el shell).
- [X] T020 [US1] Crear `apps/eventos/src/app/api/eventos/health/route.ts` (GET y POST con `received`) y
  agregar `zone` a `apps/web/src/app/api/health/route.ts`, según `contracts/api-eventos.md`.
- [X] T021 [US1] En web, quitar lo que se movió:
  - borrar `@modal/(.)fiestas`;
  - pasar `server/trips/context.ts` y `app/[locale]/mi-viaje/[tripId]/page.tsx` a
    `server/fiestas-client.ts` (implementarlo hasta que pase T016);
  - definir `editionsQuery` de la portada y del recomendador sobre `fetchEditions` en
    `apps/web/src/features/fiestas-data/editionsQuery.ts`.
- [X] T022 [US1] Revisar todos los enlaces de web a `/fiestas` y `/calendario`, y de eventos a rutas de
  web: `IntentLink`, `Link`, el buscador, las tarjetas, el pie y la portada. Ninguno debe usar navegación
  interna entre zonas (`grep` documentado en la evidencia).
- [X] T023 [US1] `npm run build -w @viajacol/eventos` y `npm run build -w @viajacol/web` en verde: las
  pruebas unitarias movidas pasan en eventos y el build de web ya no trae las rutas de fiestas.

**Checkpoint**: las dos zonas compilan y, detrás del enrutador (US7), el sitio se recorre igual.

---

## Phase 4: User Story 2 - Agregar una fiesta a «Mi viaje» desde eventos (Priority: P1)

**Goal**: el diálogo funciona en eventos con la interfaz HTTP de web, y el borrador se comparte.

**Independent Test**:

- sin sesión, agregar desde el calendario y ver la fiesta en `/mi-viaje`;
- las rutas responden 403, 401, 400, 404, 409 y 201 según el contrato.

### Tests for User Story 2

- [X] T024 [P] [US2] Escribir primero `apps/web/src/app/api/mi-viaje/viajes/route.test.ts` y
  `apps/web/src/app/api/mi-viaje/viajes/[tripId]/elementos/route.test.ts`. Cubren:
  - otro sitio → 403, sin sesión → 401 (borra el indicador), cuerpo inválido o > 1 KB → 400;
  - viaje ajeno → 404, duplicado o límite → 409, agregado → 201, falla → 503;
  - el usuario sale de la sesión, nunca del cuerpo (data-model.md: AgregarElemento.locale,
    AgregarElemento.kind, AgregarElemento.slug, AgregarElemento.day; TripSummary.count).
- [X] T025 [P] [US2] Escribir primero `apps/eventos/src/features/trips-http/httpTripActions.test.ts`: la
  traducción de 200, 201, 401, 404, 409, 503 y fallas de red a los `TripActionError` del puerto.

### Implementation for User Story 2

- [X] T026 [US2] Implementar las dos rutas de web según `contracts/api-mi-viaje.md`, reutilizando
  `listTrips` y `addFromCatalog` y el guardián de mismo sitio en `apps/web/src/server/same-site.ts`.
- [X] T027 [US2] Implementar `createHttpTripActions` en
  `apps/eventos/src/features/trips-http/httpTripActions.ts` y proveerlo en el layout de eventos con
  `TripActionsProvider`.
- [X] T028 [US2] Verificar que el borrador (`viajacol:mi-viaje-borrador`) y la cookie indicadora se leen
  igual desde las dos zonas (prueba del store en `packages/catalog` y caso E2E en US7).

**Checkpoint**: «Agregar a Mi viaje» funciona en las dos zonas, con o sin sesión.

---

## Phase 5: User Story 3 - Publicar una zona sin tocar las otras (Priority: P1)

**Goal**: infraestructura y pipeline por zona, con restauración por zona.

**Independent Test**: un cambio solo en `apps/eventos` publica solo eventos; restaurar eventos tarda
menos de 1 min y no cambia web.

### Tests for User Story 3

- [X] T029 [P] [US3] Escribir primero `scripts/deploy/changed-zones.test.mjs` (`node:test`) con las reglas
  de `contracts/zonas.md` § Pipeline: una app, paquetes, lockfile, scripts, workflow y archivos que no
  publican nada.

### Implementation for User Story 3

- [X] T030 [US3] Implementar `scripts/deploy/changed-zones.mjs` (salida JSON para la matriz) y
  `scripts/deploy/zone-info.mjs`: función, prefijo, rutas a invalidar y URL de salud de una zona, leídos
  de `zones.json`.
- [X] T031 [US3] Generalizar la compilación en `scripts/deploy/build-zone.sh <zona>`. Los estáticos van
  bajo el prefijo de la zona y las fotos solo con web. Se conservan la medición del paquete y el resumen.
  Borrar `build-web.sh`.
- [X] T032 [US3] Generalizar la publicación en `scripts/deploy/publish-zone.sh <zona>`:
  - la función se deriva del secreto existente;
  - artefacto `<zona>/<commit>.zip`;
  - invalidación de las rutas de la zona.
  Borrar `publish-web.sh` y hacer que `scripts/deploy/rollback.sh` reciba la zona.
- [X] T033 [US3] Dividir la prueba de humo en `scripts/deploy/smoke.sh <zona>`:
  - las comprobaciones de fiestas y calendario pasan a eventos;
  - cada zona comprueba su versión, su cabecera `x-viajacol-zone` y el 403 de su Function URL directa
    (obtenida con `get-function-url-config`, sin imprimirla).
- [X] T034 [US3] Reescribir `.github/workflows/deploy.yml`:
  - job `zonas`, con matriz y filtros de ruta;
  - `paquete` por zona y una sola `aprobar`;
  - `publicar` por zona, con `fail-fast: false` para que la falla de una zona no cancele las demás
    (FR-021);
  - `workflow_dispatch` con `zona` (`web`, `eventos` o `todas`) para publicar o restaurar.
- [X] T035 [US3] Terraform:
  - `infra/live/zones.tf`: lee `zones.json`, instancia `module "zone"` para cada zona distinta de la por
    defecto y define los permisos de CloudFront;
  - `infra/live/cdn.tf`: orígenes y comportamientos dinámicos por zona;
  - `infra/live/events.tf`: la política pasa al rol de eventos;
  - `infra/live/web.tf`: quitar `EVENTS_TABLE` y agregar `FIESTAS_API_URL`;
  - `infra/live/deploy.tf`: el runner publica todas las funciones de zona, con `GetFunctionUrlConfig` y
    artefactos por zona;
  - `infra/live/outputs.tf`: salidas por zona.
- [X] T036 [US3] `terraform fmt -recursive` y `terraform validate` en `infra/live`; TFLint y Checkov si
  están instalados.

**Checkpoint**: `tf.ps1 live plan` muestra solo lo esperado y el pipeline sabe publicar cada zona.

---

## Phase 6: User Story 4 - Cada zona es dueña de sus datos y de sus contratos (Priority: P2)

**Goal**: los contratos se prueban en cada zona consumidora y los datos tienen un solo dueño.

**Independent Test**: romper un campo del contrato hace fallar las pruebas de las dos zonas; el rol de web
no tiene la tabla de eventos.

- [X] T037 [P] [US4] Agregar pruebas de contrato del lado consumidor en `apps/web/tests/contracts.test.ts`
  (fiestas, cuenta y RUM) y `apps/eventos/tests/contracts.test.ts` (fiestas desde la semilla, mi-viaje y
  RUM): validan datos reales con los esquemas importados del paquete.
- [X] T038 [US4] Documentar en `packages/contracts/README.md`:
  - la regla de versiones (los cambios compatibles entran en v1; los incompatibles crean v2 al lado);
  - el dueño de cada contrato;
  - la revisión obligatoria.

---

## Phase 7: User Story 5 - Observar cada zona por separado (Priority: P2)

**Goal**: RUM distribuido con la dimensión `Zone` y la cabecera de zona en cada respuesta.

**Independent Test**: un beacon desde eventos llega a `/api/eventos/rum` con `Zone=eventos`; una zona que
no coincide responde 400.

- [X] T039 [P] [US5] Escribir primero las pruebas del manejador compartido en
  `packages/shell/src/server/rum/handler.test.ts`:
  - `zone` que no coincide → 400;
  - sin `zone` → se acepta;
  - la línea EMF lleva la `Zone` del entorno;
  - la plantilla de ruta sale del build de la zona.
- [X] T040 [US5] Mover `server/rum/*` y `server/route-modes/*` a `packages/shell/src/server/` con el
  manejador `createRumHandler` y `createRoutesHandler`. Montarlos:
  - en web: `/api/rum` y `/api/rutas`;
  - en eventos: `apps/eventos/src/app/api/eventos/rum/route.ts` y `apps/eventos/src/app/api/eventos/
    rutas/route.ts`.
  Además, el `rumQueue` del shell envía a `rumEndpoint(ZONE)` con `zone`.
- [X] T041 [US5] Cambiar `infra/live/rum.tf`: series por zona en cada gráfico y la consulta de Logs Insights
  sobre los grupos de las dos zonas, con el p75 por zona y ruta.

---

## Phase 8: User Story 6 - «Cómo está hecho» muestra las zonas (Priority: P3)

**Goal**: la tabla de rutas combina los builds de las zonas y el diagrama dibuja las zonas.

**Independent Test**: la tabla muestra el calendario como ISR de `eventos` y las fichas de sitios como
estáticas de `web`; sin eventos, avisa y muestra web.

- [X] T042 [P] [US6] Escribir primero la prueba del ViewModel de rutas con zonas en
  `apps/web/src/features/route-modes/viewmodel/` (combinación, orden y falla parcial).
- [X] T043 [US6] Implementar la consulta combinada (`/api/rutas` + `/api/eventos/rutas`), la columna
  «Zona» y el aviso de falla parcial en `apps/web/src/features/route-modes/`.
- [X] T044 [US6] Agregar la capa de zonas al diagrama en `apps/web/src/components/how-built/
  ArchitectureDiagram.tsx`, con los textos ES/EN en `packages/i18n/messages/{es,en}.json`.

---

## Phase 9: User Story 7 - Trabajar con las zonas en local (Priority: P3)

**Goal**: un comando arranca todas las zonas y el enrutador, y las pruebas E2E recorren el sitio
compuesto.

**Independent Test**: `npm run start:zones` y `http://localhost:3030/ViajaCol/fiestas` sirven eventos.

- [X] T045 [P] [US7] Escribir primero `scripts/dev/zone-router.test.mjs`: el reparto de rutas de página,
  API, recursos e inglés con `zones.json`.
- [X] T046 [US7] Implementar:
  - `scripts/dev/zone-router.mjs`: proxy con `node:http`, que pasa `Host`, transmite el cuerpo, soporta
    `upgrade` para HMR y agrega `x-viajacol-router: local`;
  - `scripts/dev/zones.mjs dev|start --port`, que arranca las apps y el enrutador y cierra todo con
    Ctrl+C.
- [X] T047 [US7] Hacer que `apps/web/playwright.config.ts` arranque las dos apps y el enrutador en el puerto
  3100. Escribir `apps/web/e2e/zonas.spec.ts`, que cubre:
  - la cabecera de zona por sección y el prefijo de recursos;
  - web → eventos → web con documentos nuevos, y fiesta en ventana solo dentro de eventos;
  - «Fiestas» marcado en el menú de eventos (FR-010) y el selector de idioma en eventos (FR-011);
  - la sesión reconocida en eventos: cookie indicadora y `/api/cuenta/yo` interceptado, como en
    `cuenta.spec.ts` (FR-012, SC-005);
  - las reglas de precarga presentes;
  - el borrador compartido;
  - el 403 de la interfaz de viajes desde otro sitio;
  - axe.
- [X] T048 [US7] Pasar Lighthouse CI a las dos zonas con `apps/web/lighthouserc.json`, contra el
  enrutador (URLs de web y de eventos). En `.github/workflows/ci.yml`:
  - el build de las dos apps;
  - las pruebas de todos los workspaces;
  - el resumen de cobertura por paquete;
  - Lighthouse con las zonas arrancadas.

---

## Phase 10: Polish & Cross-Cutting Concerns

- [X] T049 [P] Escribir el ADR `docs/adr/0013-multi-zones.md` (o el siguiente número libre): zonas en el
  borde frente a cliente e iframe (Tabla 2 y §4.3 de la U4), con las consecuencias y la evolución.
- [X] T050 [P] Escribir la guía `docs/aprendizaje/multi-zones.md`: zonas, mapa, contratos, sesión, precarga,
  despliegue y restauración, con diagramas Mermaid.
- [X] T051 [P] Agregar el laboratorio 11 («Microfrontends en la red») a la guía de DevTools en
  `docs/devtools/`: cabecera de zona, documentos, prefijo de recursos, Speculative loads y RUM por zona.
- [X] T052 [P] Actualizar `README.md` (zonas, scripts, estructura) y `CLAUDE.md` (comandos de zonas).
- [X] T053 Verificación completa, con la evidencia en `specs/014-microfrontends/evidencia.md`:
  - lint, tipos, pruebas con cobertura, builds de las dos zonas, E2E y Lighthouse;
  - los pasos locales de `quickstart.md`.
- [X] T054 `/speckit-converge` y PR con evidencia, enlace a la spec, checklist de seguridad y Auto-fix.

---

## Dependencies & Execution Order

- **Setup (T001–T004)** → **Foundational (T005–T013)**: bloquean todo.
- **US1 (T014–T023)** depende de la base. **US2 (T024–T028)** depende de US1, porque el diálogo vive en
  eventos.
- **US3 (T029–T036)** depende de US1 (tiene que existir la zona eventos). Sus tareas de Terraform
  (T035–T036) pueden ir en paralelo con US2.
- **US4 (T037–T038)** depende de los contratos (T007–T009) y de US1.
- **US5 (T039–T041)** depende de la base. T041 puede ir con T035.
- **US6 (T042–T044)** depende de US5 (`/api/eventos/rutas`).
- **US7 (T045–T048)** depende de US1. Su E2E completo (T047) depende de US2.
- **Polish (T049–T054)** al final; T049–T052 en paralelo.

### Parallel Opportunities

- T002 y T003; T005, T008 y T009; T014, T015 y T016; T024 y T025; T029 con T035; T037, T039, T042 y T045;
  T049–T052.

## Implementation Strategy

1. **MVP (US1)**: base + zona eventos detrás del enrutador local. El sitio se ve igual y cada sección
   viene de su zona.
2. **Cooperación (US2)**: el flujo de negocio entre zonas por contrato.
3. **Independencia (US3)**: infraestructura y pipeline por zona. Es lo que habilita la publicación.
4. **Gobernanza y evidencia (US4–US6)**: contratos probados, RUM por zona y «Cómo está hecho».
5. **Calidad (US7) y documentación**: E2E compuesto, Lighthouse por zona, ADR, guía y laboratorio 11.

Si el tiempo aprieta, US6 (P3) se recorta primero. US1, US2, US3 y US7 nunca se recortan: sin ellas no
hay prototipo de microfrontends.
