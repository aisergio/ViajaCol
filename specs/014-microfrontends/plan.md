# Implementation Plan: Microfrontends por zonas

**Branch**: `014-microfrontends` | **Date**: 2026-12-04 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/014-microfrontends/spec.md`

## Summary

El monolito `apps/web` se divide en dos aplicaciones Next.js que se compilan y se publican por separado.
CloudFront las reparte por ruta (Multi-Zones, integración en servidor). La zona nueva `apps/eventos` se
queda con la lista y la ficha de fiestas, el calendario y la API `/api/fiestas`, y es la única que lee la
tabla de eventos. `apps/web` sigue como zona por defecto.

Un mapa de zonas JSON en `@viajacol/contracts` es la fuente única de:

- los comportamientos de CloudFront (Terraform);
- los enlaces entre zonas y las Speculation Rules;
- la detección de cambios, la invalidación y las pruebas de humo del pipeline;
- el enrutador local.

El shell (cabecera, pie, navegación, i18n, tema, Web Vitals) y el catálogo («Agregar a Mi viaje»
incluido) pasan a los paquetes `@viajacol/shell` y `@viajacol/catalog`. Los contratos entre zonas son
esquemas Zod v1. Para agregar desde eventos, web expone una interfaz HTTP de viajes, y el diálogo recibe
el adaptador por un puerto que ya existía.

Cada zona tiene su Lambda con alias `live`, su paquete, su invalidación y su prueba de humo. `deploy.yml`
pasa a una matriz por zona con detección de cambios y restauración por zona. El RUM se vuelve distribuido
(cada zona lo monta con la dimensión `Zone`) y cada respuesta lleva `x-viajacol-zone`.

## Technical Context

**Language/Version**: TypeScript 5.9 (estricto), Node.js 24 en Lambda y CI (≥ 22.13 en local), Bash y
Node para los scripts, HCL (Terraform ≥ 1.15).

**Primary Dependencies**: Next.js 16.4.6 (App Router, Multi-Zones con `assetPrefix`), React 19.3,
next-intl 4.15, Zod 4.6, TanStack Query 5, Zustand 5, nuqs 2, Tailwind 4.3. Ninguna dependencia nueva de
ejecución: el enrutador local usa solo `node:http` y `node:net`.

**Storage**: DynamoDB `viajacol-events` (solo la lee la zona eventos), `viajacol-trips` y `viajacol-users`
(solo web). En S3, los recursos de cada zona bajo su prefijo y las fotos compartidas en `/ViajaCol/media`.

**Testing**:

- Vitest + Testing Library en cada app y paquete, con cobertura ≥ 80 % en `model/`, `viewmodel/`,
  `server/application/` y en los contratos.
- Playwright + axe a través del enrutador local, contra el sitio compuesto.
- Lighthouse CI con URLs de las dos zonas.
- Pruebas de contrato que importan los esquemas desde cada zona.

**Target Platform**: Lambda arm64 con el Lambda Web Adapter (una función por zona), detrás de CloudFront y
del Worker de Cloudflare en `aisergio.dev/ViajaCol*`.

**Project Type**: monorepo web con npm workspaces: `apps/*` (una app por zona) y `packages/*`.

**Performance Goals**:

- La página de otra zona aparece en menos de 1 s tras la intención, gracias al prerender (SC-002).
- Presupuestos de la constitución en las dos zonas: LCP ≤ 2,5 s, CLS ≤ 0,1, Lighthouse ≥ 90.
- Restaurar una zona tarda menos de 1 min (SC-004).

**Constraints**:

- Las direcciones públicas no cambian.
- Sin Lambda@Edge ni funciones avanzadas de AWS.
- Costo ≤ US$10/mes: la segunda función entra en el nivel gratuito.
- Paquete de Lambda < 250 MiB por zona.
- Sin secretos nuevos en GitHub: los nombres de las funciones se derivan del secreto existente.
- CloudFront admite 25 comportamientos por distribución. Hoy hay 4 (el de por defecto y 3 ordenados);
  con eventos serán 11 y con guías, 15 (patrones de prefijo, research D-04).

**Scale/Scope**:

- 2 zonas; la tercera llega con la spec 015.
- Unas 100 piezas de código movidas a paquetes (~6.000 líneas, sobre todo movimientos sin cambios).
- 4 contratos v1.
- 7 comportamientos de CloudFront nuevos.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cómo se cumple | Estado |
|---|---|---|
| I. Server-first | Cada zona sigue renderizando en el servidor; la integración en el borde conserva el HTML de cada dominio. `ZoneLink` y `SpeculationRules` son mínimos (un `<a>` y un `<script>` de reglas). | ✅ |
| II. MVVM con store compartido | Las vistas, los ViewModels y los modelos se mueven tal cual. El ViewModel del diálogo recibe el adaptador por su puerto (`AddToTripDialogActions`). El borrador (Zustand persistente) se comparte entre zonas por el mismo origen: estado global compartido documentado. | ✅ |
| III. Pruebas primero | Pruebas nuevas antes del código: `zoneForPath`, las reglas de precarga, la detección de cambios, la interfaz HTTP de viajes, el adaptador HTTP, el cliente de fiestas con respaldo y el RUM con zona. Las pruebas existentes se mueven con su código. Cobertura ≥ 80 % por paquete. | ✅ |
| IV. Accesible, bilingüe y rápido | El mismo shell en las dos zonas. axe en el E2E compuesto y Lighthouse por zona. Sin claves de texto nuevas fuera del catálogo ES/EN. | ✅ |
| V. Seguro por defecto | La interfaz de viajes valida con Zod, verifica la sesión y el mismo sitio, y toma el `sub` de la sesión. Eventos no tiene `AUTH_SECRET`. Mínimo privilegio en IAM (la tabla de eventos solo para eventos y el runner limitado a las dos funciones). Sin secretos nuevos. | ✅ |
| Restricciones (Terraform, costo, sin Lambda@Edge) | Todo en Terraform; CloudFront Functions y comportamientos; la segunda Lambda cuesta US$0 en el nivel gratuito. | ✅ |
| Flujo (Spec Kit, PR, aprobación) | Rama `014-microfrontends`, PR con evidencia y publicación por el pipeline con aprobación de `production`. | ✅ |

**Re-check post-design**: sin violaciones. El borrador compartido por `localStorage` y el contenido
compartido por paquete son estados y datos compartidos explícitos y documentados (data-model.md), no
excepciones.

## Project Structure

### Documentation (this feature)

```text
specs/014-microfrontends/
├── plan.md              # Este archivo
├── research.md          # Decisiones D-01 a D-13
├── data-model.md        # Mapa de zonas, contratos y estado compartido
├── quickstart.md        # Validación local, en producción, despliegue y restauración
├── contracts/
│   ├── zonas.md         # zones.json v1 y lo que se deriva de él
│   ├── api-mi-viaje.md  # Interfaz HTTP de viajes v1 (zona web)
│   ├── api-eventos.md   # /api/fiestas v1 y rutas de operación de la zona eventos
│   └── rum.md           # Beacon v1 con zona y RUM distribuido
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
packages/
├── contracts/                 # NUEVO · @viajacol/contracts
│   ├── zones.json             # Mapa de zonas v1 (fuente única)
│   └── src/{zones,fiestas,mi-viaje,cuenta,rum}.ts (+ pruebas)
├── shell/                     # NUEVO · @viajacol/shell (equipo de plataforma)
│   └── src/
│       ├── components/{layout,IntentLink,ZoneLink,SpeculationRules,providers}
│       ├── features/{account(entrada),language,navigation,search,theme,web-vitals}
│       ├── i18n/{routing,navigation,locale,metadata,clientMessages,FullMessagesLayout}
│       ├── lib/{dates,image-loader,normalize-text}
│       ├── domain/web-vitals.ts
│       └── server/{rum,route-modes,health}   # se montan en cada zona
├── catalog/                   # NUEVO · @viajacol/catalog (equipo de contenido)
│   └── src/{components/catalog,features/{catalog-filters,add-to-trip,trip-draft/model}}
├── content/  i18n/  ui/       # existentes

apps/
├── web/                       # zona por defecto (pierde fiestas, calendario y la tabla de eventos)
│   └── src/app/api/mi-viaje/viajes/…        # NUEVO: interfaz HTTP de viajes
└── eventos/                   # NUEVO · zona eventos (puerto 3102 en local)
    ├── next.config.ts         # basePath /ViajaCol, assetPrefix /ViajaCol/eventos-static, ZONE=eventos
    └── src/
        ├── app/[locale]/{fiestas,fiestas/[slug],calendario,@modal/(.)fiestas/[slug]}
        ├── app/api/{fiestas,eventos/{health,rutas,rum}}
        ├── features/{festival-calendar,festival-countdown,trips-http}
        └── server/{application/festivals,infrastructure/…,festival-services}

infra/live/
├── zones.tf                   # NUEVO: lee zones.json, módulo por zona y permisos
├── cdn.tf                     # orígenes y comportamientos generados por zona
├── deploy.tf  rum.tf  events.tf  web.tf   # ajustados por zona

scripts/
├── dev/{zone-router.mjs,zones.mjs}          # NUEVO
└── deploy/{changed-zones.mjs,build-zone.sh,publish-zone.sh,rollback.sh,smoke.sh}

docs/
├── adr/00NN-multi-zones.md · aprendizaje/multi-zones.md · devtools (laboratorio 11)
```

**Structure Decision**: una app Next.js por zona dentro de `apps/` y paquetes compartidos en `packages/`,
el mismo monorepo con npm workspaces de la E2. Las zonas no se importan entre sí: solo dependen de los
paquetes (en el build) y de los contratos HTTP (en ejecución).

## Complexity Tracking

| Complejidad agregada | Por qué se necesita | Alternativa más simple descartada porque |
|---|---|---|
| Segunda app Next.js y segunda Lambda | Es el despliegue independiente que pide la spec (FR-001, FR-018) | Una sola app no permite publicar eventos sin web |
| Tres paquetes nuevos | El shell y el catálogo los usan las dos zonas; los contratos son la gobernanza | Copiar el código diverge; un solo paquete crece sin dueño |
| Enrutador local | Sin él no se puede probar la composición antes de publicar | Los rewrites en web acoplan la zona web a las demás |
