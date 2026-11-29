# Implementation Plan: Calendario de fiestas

**Branch**: `005-calendario-fiestas` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/005-calendario-fiestas/spec.md`

## Summary

- **Datos:** tabla DynamoDB `viajacol-events` con la clave `festival` + `start`. Terraform la siembra
  desde `infra/live/seeds/festival-editions.json`: 26 ediciones de diciembre de 2026 a diciembre de
  2027, cada una con su fuente. Cambiar una fecha es editar el JSON y aplicar Terraform, sin publicar el
  sitio (research D-01, D-02).
- **API:** `GET /api/fiestas` lee la tabla, valida cada edición con Zod y responde con
  `Cache-Control: public, max-age=300, s-maxage=3600, stale-while-revalidate=86400`. CloudFront la
  guarda: la política `dynamic` respeta el encabezado y no usa cookies en la clave (D-03).
- **Calendario:** `/calendario` y `/en/calendario`. El catálogo de fiestas (nombre, región, municipio,
  UNESCO) llega en el HTML. Los filtros `mes`, `region` y `unesco` viven en la URL con nuqs (D-04, D-05).
  - Plan original: páginas estáticas, con las ediciones cargadas en el cliente con TanStack Query.
  - Después de T040: ISR de una hora. El servidor dibuja el calendario con las ediciones y TanStack Query
    arranca con esos datos (D-11).
- **Cuenta regresiva:** una función pura en hora de Colombia, que la vista vuelve a calcular cada
  minuto. Aparece en el calendario y en la ficha, como isla de cliente que comparte la caché de
  TanStack Query (D-06, D-07).
- **«Agregar a Mi viaje»:** el botón de la spec 007 recibe la ventana de la edición. El diálogo propone
  primero los viajes que se cruzan con ella y agrega la fiesta al día en que empieza; `addCatalogItem`
  y `agregarAlViaje` aceptan un día opcional (D-08).
- **«Mi viaje»:** `festivalsForTrip` compara con las ediciones, guardadas una hora en memoria, y vuelve a
  los meses del catálogo si la tabla no responde (D-09).

## Technical Context

**Language/Version**: TypeScript 5.9 estricto. Node 22.13+ en CI y Node 26 en local.

**Primary Dependencies**:
- ya instalados: Next.js 16.4.6, React 19.3.1, next-intl 4.15.3, nuqs 2.10.3, Zod 4.6.7,
  `@aws-sdk/lib-dynamodb` 3.1178.0;
- nuevo: `@tanstack/react-query`, con versión exacta (Complexity Tracking).

**Storage**: DynamoDB `viajacol-events`, bajo demanda; la semilla versionada en `infra/live/seeds`.

**Testing**:
- Vitest:
  - modelo del calendario (ventana de doce meses, agrupación, filtros) y cuenta regresiva;
  - ViewModels con `renderHook`, caso de uso con un doble del puerto, adaptador con un cliente falso y
    Route Handler (encabezados, 503);
  - validación de la semilla contra el catálogo (cada fiesta con su próxima edición y fuente);
  - día sugerido al agregar a un viaje y fiestas del viaje por fechas exactas.
- Playwright + axe: el calendario con la API interceptada (los datos salen de la semilla), filtros en la
  URL y «atrás», cuenta regresiva con el reloj fijo, error y reintento, en ES y EN. Con D-11, también el
  HTML del servidor (tarjetas y `s-maxage=3600`), la página sin JavaScript y la API caída.
- Después de publicar (T040): Lighthouse del calendario, la API desde la caché de CloudFront y el botón
  con un viaje real.

**Target Platform**: navegadores modernos; servidor en Lambda arm64 (spec 003), con un permiso nuevo.

**Project Type**: aplicación web en monorepo (`apps/web` + `packages/*`).

**Performance Goals**:
- calendario: Lighthouse móvil ≥ 90, LCP ≤ 2,5 s y CLS ≤ 0,1. El plan suponía que el LCP sería el
  encabezado estático, pero en español fue el texto de «Próxima fiesta», que llegaba con los datos. Con
  D-11 el HTML ya trae el calendario completo;
- lista de fiestas y fichas sin cambios: la cuenta regresiva reserva su línea y no participa en el LCP.

**Constraints**:
- la cuenta de AWS admite 10 ejecuciones simultáneas: la CDN absorbe las visitas a la API;
- sin cargo fijo: la tabla bajo demanda cuesta centavos con el uso de demostración;
- `EVENTS_TABLE` no entra en la configuración de la cuenta: si faltara, solo fallaría la API de fiestas,
  nunca el inicio de sesión (lección de `TRIPS_TABLE` en la spec 007).

**Scale/Scope**: 24 fiestas y 26 ediciones; 1 página nueva por idioma y 1 Route Handler.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cumplimiento |
|---|---|
| I. Server-first | El calendario se dibuja en el servidor con ISR de una hora y se hidrata tal cual (D-11). Solo se dibujan en el cliente los controles de los filtros y las cuentas regresivas |
| II. MVVM con store compartido | `features/festival-calendar` y `features/festival-countdown` con `model/`, `viewmodel/` y `view/`. El caso de uso está en `src/server/application/festivals`. La tabla de estado está abajo |
| III. Pruebas primero | Pruebas antes del código en el modelo, los ViewModels, el caso de uso, el adaptador, el Route Handler y la semilla; E2E con axe por historia |
| IV. Accesible, bilingüe y rápido | Encabezado por mes, listas, filtros con etiqueta y cuenta regresiva sin anuncios repetidos. Textos en ES y EN. Altura reservada para no mover el diseño |
| V. Seguro por defecto | La API es pública y de solo lectura, no recibe parámetros y valida lo que lee. La política IAM solo permite `Scan` y `Query` en la tabla. El día sugerido se valida en la Server Action |
| Infraestructura y costo | Todo en Terraform (`infra/live/events.tf`), incluidas las filas. Costo adicional ≈ US$0 |

**Resultado:** pasa. La dependencia nueva está justificada en Complexity Tracking.

### Modelo de estado de la spec

| Estado | Tipo | Dónde vive | Quién lo cambia | Cómo se rastrea |
|---|---|---|---|---|
| Ediciones de las fiestas | Remoto | Caché de TanStack Query, clave `['festival-editions']` | El servidor (tabla y API) | Network (`/api/fiestas`) y la clave de la consulta |
| Filtros | Global por URL | `?mes=&region=&unesco=` con nuqs | El visitante | Barra de direcciones e historial |
| Meses y tarjetas visibles | Derivado | `useFestivalCalendarViewModel` | Nadie: se calcula | React DevTools |
| La hora actual | Local | `useNow` (intervalo de 60 s) | El temporizador | React DevTools |
| Cuenta regresiva | Derivado | `countdown(ahora, edición)` | Nadie: se calcula | — |
| Viaje propuesto y día | Derivado | `useAddToTripDialogViewModel` | Nadie: se calcula | React DevTools |

## Project Structure

### Documentation (this feature)

```text
specs/005-calendario-fiestas/
├── spec.md
├── plan.md              # este archivo
├── research.md          # decisiones D-01 a D-11
├── data-model.md        # edición de fiesta y reglas
├── quickstart.md        # variables, Terraform y verificación
├── contracts/
│   └── api.md           # GET /api/fiestas, páginas y filtros
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
infra/live/
├── events.tf                       # tabla, filas sembradas, permiso y salida
├── seeds/festival-editions.json    # 26 ediciones con su fuente
└── web.tf                          # EVENTS_TABLE
apps/web/src/
├── domain/festival-edition.ts      # esquema, cruce de fechas y próxima edición
├── app/api/fiestas/route.ts        # GET con caché de CDN
├── app/[locale]/calendario/page.tsx
├── components/providers/QueryProvider.tsx   # un QueryClient por pestaña
├── features/festival-calendar/{model,viewmodel,view}/
├── features/festival-countdown/{model,viewmodel,view}/
├── features/add-to-trip/                     # ventana de la edición y día sugerido
├── server/application/festivals/             # puerto y caso de uso
├── server/infrastructure/dynamodb/festival-editions-repository.ts
├── server/festival-services.ts
└── server/trips/context.ts                   # fiestas del viaje por fechas exactas
scripts/deploy/smoke.sh                       # /api/fiestas y /calendario
```

**Structure Decision**: en la E3, el calendario será parte de la zona `eventos` (plan del proyecto).
Las ediciones se leen solo por la API o por el repositorio del servidor, nunca desde la semilla, para
que la zona pueda publicarse sin cambiar los datos.

## Complexity Tracking

| Pieza | Por qué hace falta | Alternativa más simple descartada |
|---|---|---|
| `@tanstack/react-query` | Estado remoto con caché compartida entre el calendario y la ficha, reintento, estados de carga y error, y datos frescos al volver a la pestaña. Es la herramienta del plan para el estado remoto | `fetch` en un `useEffect`: habría que reescribir la caché, la deduplicación y el reintento |
| Filas sembradas con Terraform | La constitución pide todo en Terraform; las fechas quedan versionadas con su fuente y se aplican sin publicar | Un script con `BatchWriteItem`: paso manual y sin plan previo |
| Día opcional en `addCatalogItem` | La spec pide agregar la fiesta en el día de su edición (US4) | Agregarla a «Sin día» y pedir moverla: un paso más para el usuario |
