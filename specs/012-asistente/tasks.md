---

description: "Tareas de la spec 012: asistente de viaje con IA"
---

# Tasks: Asistente de viaje con IA

**Input**: Design documents from `/specs/012-asistente/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api-asistente.md, quickstart.md

**Tests**: la constitución (principio III) exige pruebas primero en contratos, casos de uso, stores y ViewModels, y un
E2E con axe por criterio de aceptación.

**Organization**: por historia de usuario. Las tareas «(operativa)» necesitan el OK, la sesión de AWS o la aprobación
del usuario.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: puede ir en paralelo (archivos distintos, sin dependencias pendientes)
- **[Story]**: historia de la spec (US1 a US5)

## Path Conventions

- Contrato: `packages/contracts/src/`
- UI compartida: `packages/catalog/src/features/assistant/`
- Servicio: `apps/web/src/app/api/asistente/`, `apps/web/src/server/application/assistant/` y
  `apps/web/src/server/assistant/`
- Infraestructura: `infra/live/`

---

## Phase 1: Setup

- [X] T001 [P] Contrato v1 con pruebas primero en `packages/contracts/src/asistente.ts` y `asistente.test.ts`:
  esquemas Zod de `AssistantRequest` (data-model.md `AssistantRequest.locale`, `.zone`, `.messages`),
  `AssistantTurn` (`AssistantTurn.role`, `.content`), `AssistantEvent` (`AssistantEvent.type` y sus campos),
  `AssistantCard` (`AssistantCard.kind`, `.slug`, `.name`, `.region`, `.href`, `.addable`, `.window`) y
  `AssistantError` (`AssistantError.error`, `.scope`, `.retryAfter`); exportarlo como `./asistente` en
  `packages/contracts/package.json`
- [X] T002 [P] Namespace `assistant` en `packages/i18n/messages/es.json` y `en.json`: botón, título, saludo, 3
  preguntas de ejemplo, campo, enviar, cerrar, nueva conversación, «Respondiendo…», aviso de IA, tipos de tarjeta,
  errores (proveedor, tiempo, límite con minutos, no disponible, entrada) y reintentar
- [X] T003 Configuración del asistente con pruebas en `apps/web/src/server/assistant/config.ts` y `config.test.ts`
  (data-model.md `AssistantConfig`): sin `ASSISTANT_PROVIDER`, `simulado` fuera de producción y `none` en
  producción; límites desde `ASSISTANT_LIMITS` con valores por defecto 6, 30 y 250

---

## Phase 2: Foundational (bloquea todas las historias)

- [X] T004 [P] Puerto `ModelProvider` y proveedor simulado con pruebas en
  `apps/web/src/server/assistant/providers/provider.ts`, `simulated.ts` y `simulated.test.ts` (fragmentos
  deterministas que citan `[1]` y `[2]`)
- [X] T005 [P] Reglas de límites sobre un puerto de contadores, pruebas primero, en
  `apps/web/src/server/application/assistant/limits.ts` y `limits.test.ts` (data-model.md `LimitCounter.pk`,
  `LimitCounter.c` y `LimitCounter.expiresAt`; minuto, día y sitio; `retryAfter` y `scope`)
- [X] T006 [P] Lector NDJSON del cliente, pruebas primero, en
  `packages/catalog/src/features/assistant/model/readAssistantStream.ts` y `readAssistantStream.test.ts` (líneas
  partidas entre fragmentos, eventos validados con el contrato, errores HTTP con su cuerpo)
- [X] T007 Fábrica de proveedores en `apps/web/src/server/assistant/providers/index.ts` (`none` → no disponible)

**Checkpoint**: contrato, configuración, proveedor simulado, límites y lector listos.

---

## Phase 3: User Story 1 - Preguntar por el catálogo desde cualquier página (Priority: P1) 🎯 MVP

**Goal**: el botón abre el panel en las tres zonas y las respuestas citan el catálogo con tarjetas válidas.

**Independent Test**: abrir el asistente en `/ViajaCol/guias/pacifica`, preguntar por platos y abrir una tarjeta;
repetir en web y eventos.

### Tests for User Story 1 ⚠️

- [X] T008 [P] [US1] Pruebas de candidatos en `apps/web/src/server/application/assistant/candidates.test.ts`:
  regiones con alias, meses en español e inglés, ranking del índice, guía de la región, sin repetidos, tope de 14 y
  `href` con `/en`
- [X] T009 [P] [US1] Pruebas de citas en `apps/web/src/server/application/assistant/citations.test.ts`: válidas,
  repetidas, fuera de rango y máximo 4 tarjetas (data-model.md `AssistantCard.slug` y `.href`)
- [X] T010 [P] [US1] Pruebas del prompt en `apps/web/src/server/application/assistant/prompt.test.ts`: idioma,
  reglas (D-10), lista numerada e historial recortado a 6 turnos (data-model.md `AssistantTurn.content`)
- [X] T011 [P] [US1] Pruebas del caso de uso en `apps/web/src/server/application/assistant/askAssistant.test.ts`
  con el proveedor simulado y contadores falsos: `delta`… `cards` `done`; error del proveedor; corte a los 20 s con
  texto (`incompleta`) y sin texto (`error tiempo`)

### Implementation for User Story 1

- [X] T012 [US1] Candidatos en `apps/web/src/server/application/assistant/candidates.ts` (`buildSearchIndex` de
  `@viajacol/content`, `rankSearchResults` del shell, `getRegionCards`, meses; data-model.md `Candidate`)
- [X] T013 [US1] Citas en `apps/web/src/server/application/assistant/citations.ts`
- [X] T014 [US1] Prompt en `apps/web/src/server/application/assistant/prompt.ts`
- [X] T015 [US1] Caso de uso `askAssistant` en `apps/web/src/server/application/assistant/askAssistant.ts`
  (candidatos → prompt → proveedor → eventos, con 20 s de espera y `max_tokens` 400)
- [X] T016 [US1] Route Handler en `apps/web/src/app/api/asistente/route.ts` según `contracts/api-asistente.md`:
  `GET` de salud; `POST` con 403 (`isMarkedCrossSite`), 400 (Zod), 503, 429 y NDJSON con
  `cache-control: private, no-store`
- [X] T017 [P] [US1] Store con pruebas en `packages/catalog/src/features/assistant/model/assistantStore.ts` y
  `assistantStore.test.ts` (turnos, `sessionStorage`, «Nueva conversación», últimos 6 turnos completos)
- [X] T018 [US1] ViewModel con pruebas en `packages/catalog/src/features/assistant/viewmodel/useAssistantViewModel.ts`
  y `useAssistantViewModel.test.tsx` (enviar, texto progresivo, tarjetas, fin, error, reintentar, límite y no
  disponible)
- [X] T019 [US1] Vistas en `packages/catalog/src/features/assistant/view/`: `AssistantLauncher.tsx` (48 px, fijo,
  `import()` del panel por intención), `AssistantPanel.tsx` (foco, `Esc`, pantalla completa en angosto,
  `aria-live`), `AssistantMessage.tsx` (sin marcas `[n]`) y `AssistantCard.tsx` (enlace, tipo y región)
- [X] T020 [US1] Exportar la funcionalidad en `packages/catalog/package.json` y montar `AssistantLauncher` dentro
  del proveedor de Mi viaje en `apps/web/src/app/[locale]/layout.tsx`, `apps/eventos/src/app/[locale]/layout.tsx` y
  `apps/guias/src/app/[locale]/layout.tsx`
- [X] T021 [US1] E2E en `apps/web/e2e/asistente.spec.ts` con `ASSISTANT_PROVIDER=simulado`: abrir en web, eventos y
  guías; preguntar; texto y tarjetas; `Esc` devuelve el foco; inglés; axe sin violaciones

**Checkpoint**: US1 funciona en las tres zonas con el proveedor simulado.

---

## Phase 4: User Story 2 - Armar el viaje con el asistente (Priority: P1)

**Goal**: con sesión, el asistente usa el viaje y sus tarjetas agregan a Mi viaje con el diálogo existente.

**Independent Test**: con la cuenta de prueba y el viaje «Pacífico», pedir ideas y agregar San Pacho desde una
tarjeta.

- [X] T022 [P] [US2] Pruebas del contexto del viaje en `apps/web/src/server/application/assistant/tripContext.test.ts`
  (data-model.md `TripContext`: hasta 3 viajes, próximos primero, 10 elementos, sin correo ni nombre)
- [X] T023 [US2] Contexto del viaje en `apps/web/src/server/application/assistant/tripContext.ts`, integrado en
  `askAssistant.ts` y `candidates.ts` (regiones y elementos del viaje; `window` de las ediciones con el cliente de
  fiestas)
- [X] T024 [US2] `AddToTripButton` en `AssistantCard.tsx` cuando la tarjeta es agregable (data-model.md
  `AssistantCard.addable` y `AssistantCard.window`), con su caso en `apps/web/e2e/asistente.spec.ts`
- [X] T025 [US2] Prueba en `askAssistant.test.ts`: un mensaje que pide cambiar Mi viaje no produce escrituras (el caso
  de uso solo lee)

---

## Phase 5: User Story 3 - Cambiar de proveedor sin tocar el código (Priority: P2)

**Goal**: Workers AI en producción y Bedrock listo por configuración.

**Independent Test**: el mismo caso del asistente pasa con los adaptadores simulados de los dos proveedores.

- [X] T026 [P] [US3] Adaptador Workers AI con pruebas en `apps/web/src/server/assistant/providers/workers-ai.ts` y
  `workers-ai.test.ts` (SSE con `fetch` simulado, `[DONE]`, errores 401, 429 y 5xx, corte a los 20 s)
- [X] T027 [US3] Token desde SSM en `apps/web/src/server/assistant/token.ts` (en caché; el valor de relleno
  `sin-token` → no disponible)
- [ ] T028 [US3] (requiere permiso para instalar `@aws-sdk/client-bedrock-runtime`) Adaptador Bedrock con pruebas en
  `apps/web/src/server/assistant/providers/bedrock.ts` y `bedrock.test.ts`, con `import()` dinámico
- [X] T029 [US3] Prueba de paridad en `apps/web/src/server/assistant/providers/parity.test.ts`: el caso de uso da la
  misma salida normalizada con cada adaptador (SC-007)

---

## Phase 6: User Story 4 - Uso con límites, costo controlado y privacidad (Priority: P2)

**Goal**: límites globales, visitante anónimo y registro sin texto.

**Independent Test**: pasar el límite por minuto y ver el aviso; revisar que el registro no trae texto.

- [X] T030 [P] [US4] Visitante con pruebas en `apps/web/src/server/assistant/visitor.ts` y `visitor.test.ts` (HMAC
  con sal diaria del secreto de sesión; IP de `x-forwarded-for` o `cf-connecting-ip`)
- [X] T031 [US4] Contadores en DynamoDB con pruebas en `apps/web/src/server/assistant/dynamo-limits.ts` y
  `dynamo-limits.test.ts` (`UpdateItem ADD` con condición y TTL; data-model.md `LimitCounter.pk` y `.expiresAt`)
- [X] T032 [US4] Registro estructurado con pruebas en `apps/web/src/server/assistant/log.ts` y `log.test.ts` (D-11;
  sin texto de mensajes), usado por `route.ts`
- [X] T033 [US4] Mensajes de límite (con el tiempo de espera) y de no disponible en `AssistantPanel.tsx`, con su caso
  en el ViewModel

---

## Phase 7: User Story 5 - Observar el asistente (Priority: P3)

- [X] T034 [US5] Gráfico de Logs Insights del asistente en `infra/live/rum.tf`: mensajes, resultados y p75 de
  `firstMs` por `zone` y `provider` sobre el grupo de registros de web

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T035 Terraform en `infra/live/assistant.tf`, `variables.tf` y `web.tf`: tabla `viajacol-assistant-limits` con
  TTL y etiquetas; parámetro SSM SecureString desde `var.workers_ai_token` (sensible, con relleno `sin-token`);
  política `web_assistant` (`UpdateItem` en la tabla, `GetParameters` y `kms:Decrypt` del parámetro,
  `InvokeModelWithResponseStream` de Nova 2 Lite); variables de entorno de data-model.md `AssistantConfig`
- [X] T036 Prueba de humo en `scripts/deploy/smoke.sh` (`smoke_web`: salud, 400 y 403 del asistente)
- [X] T037 [P] Documentación: `docs/adr/0016-asistente-con-ia.md` (proveedor, desviaciones, límites, privacidad),
  `docs/aprendizaje/asistente-con-ia.md`, la línea del asistente en `CLAUDE.md` y el README; confirmar que
  `/api/rutas` lista `/api/asistente` de la zona web («Cómo está hecho», FR-025)
- [X] T038 Validación local completa: `npm run format:check`, `npm run lint`, `npm run typecheck`,
  `npm run test:coverage`, `npm run test:scripts`, `npm run build:zones` y `npm run e2e`
- [X] T039 (operativa) Con `aws login` y el OK del usuario: plan guardado con `-target` y apply (quickstart §3),
  antes de aprobar el despliegue
- [X] T040 (operativa) Con el OK del usuario: solicitud de cuota de Nova 2 Lite en Service Quotas y su registro
- [X] T041 (operativa) Fusionar el PR con el OK del usuario; el usuario aprueba el despliegue de las tres zonas;
  comprobar la prueba de humo y la salud del asistente
- [X] T042 Evidencia en `specs/012-asistente/evidencia.md` (SC-001 a SC-010: 20 preguntas del catálogo, 20 fuera de
  tema o de instrucciones, límites, registro sin texto y tablero) y su PR. Hecha con una muestra de 6 + 7
  preguntas; lo que falta pasa a T043
- [ ] T043 (operativa) Batería completa en producción en otro día (por el tope diario de 30 mensajes por
  visitante): 20 preguntas del catálogo y 20 fuera de tema o de instrucciones, y US2 con la cuenta de prueba y el
  viaje «Pacífico»; sumar los resultados a `evidencia.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (1)** → **Foundational (2)** → historias.
- **US1 (3)** es el MVP. **US2 (4)** depende de las tarjetas de US1. **US3 (5)** y **US4 (6)** dependen del caso de
  uso de US1. **US5 (7)** depende del registro de US4.
- **Polish (8)**: T035 y T036 pueden ir en paralelo con US2–US4; T039–T042 van al final.

### Within Each User Story

- Pruebas primero (deben fallar), luego modelo, caso de uso, endpoint y vista.

### Parallel Opportunities

- T001, T002 y T003; T004, T005 y T006; T008 a T011; T017 con T012–T016; T022, T026 y T030; T037 con T035–T036.

## Parallel Example: User Story 1

```text
T008 candidates.test.ts · T009 citations.test.ts · T010 prompt.test.ts · T011 askAssistant.test.ts
(después) T012–T015 en orden · T017 assistantStore en paralelo
```

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Fases 1 y 2.
2. US1 con el proveedor simulado y su E2E.
3. Workers AI (T026–T027) para producción.

### Incremental Delivery

US1 → US2 → US3 (Workers AI; Bedrock con permiso) → US4 → US5 → Polish y despliegue.

## Notes

- Ninguna tarea guarda el texto de las conversaciones en el servidor ni en los registros.
- El token nunca pasa por el chat: el usuario lo guarda en `TF_VAR_workers_ai_token`.
- La cuota de Nova puede no aprobarse antes de la entrega; la evidencia lo registra.
