# Implementation Plan: Asistente de viaje con IA

**Branch**: `012-asistente` | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `specs/012-asistente/spec.md`

## Summary

Un asistente de viaje que se abre con un botón flotante en las tres zonas (web, eventos y guías), responde en
español o inglés con el contenido del catálogo y, a quien tiene sesión, le sugiere elementos que agrega a Mi viaje
con el diálogo que ya existe. El servicio vive en la zona web como Route Handler `/api/asistente`, que valida la
entrada, aplica los límites, arma los candidatos del catálogo (y el viaje, con sesión), llama al proveedor del
modelo y devuelve la respuesta de forma progresiva en NDJSON, terminada con las tarjetas que el servidor validó a
partir de las citas `[n]` del modelo.

El proveedor es un puerto con dos adaptadores: Workers AI de Cloudflare (endpoint compatible con OpenAI, modelo
`@cf/google/gemma-4-26b-a4b-it`, disponible en el plan gratuito) y Amazon Nova 2 Lite por Bedrock ConverseStream,
más un proveedor simulado para pruebas y desarrollo local. Cambiar de proveedor es una variable de entorno que fija
Terraform. La UI vive en el paquete compartido del catálogo, porque muestra tarjetas con «Agregar a Mi viaje» y el
shell no puede importar el catálogo.

## Technical Context

**Language/Version**: TypeScript 5 estricto, Node.js 24 en Lambda (arm64), React 19.3, Next.js 16.4

**Primary Dependencies**: next-intl, Zustand (con `persist` en `sessionStorage`), Zod 4, `@aws-sdk/client-dynamodb`,
`@aws-sdk/client-ssm` (ya usados en web) y `@aws-sdk/client-bedrock-runtime` (nuevo, solo para el adaptador de
Bedrock, cargado con `import()` dinámico). Workers AI se llama con `fetch` y SSE, sin SDK nuevo.

**Storage**: tabla DynamoDB nueva `viajacol-assistant-limits` (PAY_PER_REQUEST, TTL) para los contadores; las
conversaciones viven solo en `sessionStorage` del navegador; los viajes salen de la tabla `viajacol-trips` existente
por el caso de uso `listTrips`.

**Testing**: Vitest + Testing Library (contrato, casos de uso, adaptadores con `fetch` y cliente simulados, store y
ViewModel); Playwright + axe en el sitio compuesto con el proveedor simulado; prueba de humo de web.

**Target Platform**: las tres zonas Next.js en Lambda detrás de CloudFront y el Worker de Cloudflare
(`aisergio.dev/ViajaCol*`), con respuesta en streaming por el Lambda Web Adapter.

**Project Type**: monorepo web (apps/web, apps/eventos, apps/guias y paquetes compartidos).

**Performance Goals**: primer texto en < 4 s en el p75 y respuesta completa en < 15 s (SC-002); el panel listo en
< 1 s tras el clic (SC-001); ninguna página pierde sus presupuestos (SC-006).

**Constraints**: entrada de 500 caracteres y 6 turnos; respuesta de 400 tokens como máximo; 20 s de espera del
proveedor; 6 mensajes por minuto y 30 por día por visitante y 250 por día en el sitio (unos 26 neuronas por mensaje
con Gemma 4: 6.500 de las 10.000 neuronas diarias gratuitas); costo mensual < US$10.

**Scale/Scope**: prototipo académico; 96 fichas y 6 guías; decenas de conversaciones al día.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cómo se cumple | Estado |
|---|---|---|
| I. Server-first | El modelo, los candidatos, los límites y el contexto del viaje se resuelven en el servidor. En el cliente solo están el lanzador (una isla mínima) y el panel, que se carga por intención. | ✅ |
| II. MVVM con store compartido | View: `AssistantLauncher`, `AssistantPanel`, `AssistantMessage`, `AssistantCard`. ViewModel: `useAssistantViewModel`. Model: caso de uso `askAssistant` en `src/server/application/assistant`, servicio de cliente `readAssistantStream` y store Zustand `assistantStore`. Estado: ver «Estado» abajo. | ✅ |
| III. Pruebas primero | Contrato, candidatos, citas, prompt, límites, caso de uso, adaptadores, store y ViewModel con pruebas antes del código; cobertura ≥ 80 % en `viewmodel/`, `stores/`/`model/` y `src/server/application/`; E2E con axe por criterio de aceptación. | ✅ |
| IV. Accesible, bilingüe y rápido | Botón de 48 px con nombre accesible; foco gestionado; `Esc`; anuncio «Respondiendo…» y respuesta completa en `aria-live="polite"`; claves ES/EN en `packages/i18n` (la prueba de claves cubre el namespace nuevo); panel cargado por intención y sin efecto en LCP ni CLS. | ✅ |
| V. Seguro por defecto | Zod en la entrada y en cada evento; rechazo de peticiones de otro sitio (`isMarkedCrossSite`); identidad solo de la sesión; token en SSM SecureString leído en el servidor; sin llaves de AWS de larga duración (Bedrock usa el rol de la función); sin texto de conversaciones en los registros. | ✅ |
| Infraestructura en Terraform | Tabla, parámetro SSM, política IAM, variables de entorno y gráfico del tablero en Terraform. Pedir la cuota de Nova es una autorización de AWS fuera de Terraform, permitida por la constitución. | ✅ |
| Costo e IA con cuotas | Workers AI en su asignación gratuita (si se agota, falla sin cobrar en el plan Free); límites por visitante y del sitio; DynamoDB bajo demanda; sin métricas personalizadas nuevas (Logs Insights). | ✅ |

**Desviaciones aceptadas** (van al ADR 0016 y a los «ajustes realizados» de la E3):

1. El modelo corre en Cloudflare (Workers AI), fuera de AWS, mientras la cuota de Bedrock siga en 0. Cloudflare ya
   es parte de la plataforma (el Worker del borde) y el puerto de proveedor permite volver a AWS con configuración.
2. El botón «del shell» se implementa en el paquete compartido del catálogo (`@viajacol/catalog`), que depende del
   shell; el shell no puede importar las tarjetas ni «Agregar a Mi viaje». Cada zona lo monta en su layout, como ya
   hace con `WebVitalsReporter`.

### Estado (las tres preguntas de la constitución)

| Estado | Dónde vive | Quién lo cambia | Cómo se rastrea | Clase |
|---|---|---|---|---|
| Conversación (turnos, idioma, zona de origen) | `assistantStore` (Zustand + `sessionStorage`) | `useAssistantViewModel` (enviar, recibir eventos, nueva conversación) | Devtools de Zustand en desarrollo; pruebas del store | Global compartido, por pestaña |
| Panel abierto o cerrado | Estado local del lanzador | El lanzador | — | Local |
| Respuesta en curso (texto parcial, estado, error) | `assistantStore` (turno en curso) | ViewModel con los eventos del servicio | Pruebas del ViewModel | Global compartido |
| Contadores de límites | Tabla `viajacol-assistant-limits` | `askAssistant` (servidor) | Registro estructurado (`outcome=limite`) | Servidor |
| Contexto del viaje | Se arma por mensaje desde `listTrips` | Nadie lo guarda | — | Servidor, derivado |

## Project Structure

### Documentation (this feature)

```text
specs/012-asistente/
├── plan.md              # Este archivo
├── research.md          # Decisiones D-01 a D-12
├── data-model.md        # Entidades y validaciones
├── quickstart.md        # Cómo validar de punta a punta
├── contracts/
│   └── api-asistente.md # POST y GET /ViajaCol/api/asistente, eventos NDJSON
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
packages/contracts/src/
└── asistente.ts                      # contrato v1 (Zod): petición, eventos, errores

packages/catalog/src/features/assistant/
├── model/assistantStore.ts           # conversación de la pestaña (Zustand + sessionStorage)
├── model/readAssistantStream.ts      # servicio de cliente: lector NDJSON
├── viewmodel/useAssistantViewModel.ts
└── view/
    ├── AssistantLauncher.tsx         # botón flotante; carga el panel por intención
    ├── AssistantPanel.tsx            # panel (carga diferida)
    ├── AssistantMessage.tsx
    └── AssistantCard.tsx             # tarjeta con enlace y AddToTripButton

packages/i18n/messages/{es,en}.json   # namespace "assistant"

apps/web/src/
├── app/api/asistente/route.ts        # POST (streaming) y GET (salud)
├── server/application/assistant/     # casos de uso y reglas (cobertura ≥ 80 %)
│   ├── askAssistant.ts
│   ├── candidates.ts                 # candidatos del catálogo, regiones, meses y viaje
│   ├── citations.ts                  # [n] → tarjetas validadas (máximo 4)
│   ├── prompt.ts                     # instrucciones y mensajes para el modelo
│   └── limits.ts                     # reglas de límites sobre un puerto de contadores
└── server/assistant/                 # adaptadores
    ├── config.ts                     # variables de entorno
    ├── providers/{workers-ai,bedrock,simulated,index}.ts
    ├── dynamo-limits.ts              # contadores atómicos con TTL
    ├── token.ts                      # token de Workers AI desde SSM (en caché)
    ├── visitor.ts                    # HMAC de la IP con sal diaria
    └── log.ts                        # línea de registro estructurada

apps/{web,eventos,guias}/src/app/[locale]/layout.tsx   # montan AssistantLauncher
apps/web/e2e/asistente.spec.ts                         # E2E con axe en las tres zonas

infra/live/
├── assistant.tf                      # tabla, parámetro SSM, política IAM
├── web.tf                            # variables de entorno del asistente
├── variables.tf                      # workers_ai_token (sensible), proveedor y modelo
└── rum.tf                            # gráfico de Logs Insights del asistente

scripts/deploy/smoke.sh               # smoke_web: salud y rechazos del asistente
docs/adr/0016-asistente-con-ia.md
docs/aprendizaje/asistente-con-ia.md
```

**Structure Decision**: el servicio es un caso de uso más de la zona web (que ya tiene la sesión, Mi viaje y el
cliente de fiestas), con sus adaptadores en `server/assistant`. La UI es una funcionalidad del paquete del
catálogo, montada por cada zona; eventos y guías no suman código de servidor.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Tabla DynamoDB nueva | Los límites por visitante y del sitio deben valer entre instancias de Lambda | Un contador en memoria por instancia (como el RUM) multiplica el límite por el número de instancias y no da un tope diario real |
| Puerto con dos adaptadores | El usuario pidió poder pasar a Bedrock con configuración | Un solo adaptador obligaría a cambiar código el día que AWS apruebe la cuota |
