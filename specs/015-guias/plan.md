# Implementation Plan: Zona de guías

**Branch**: `015-guias` | **Date**: 2026-12-07 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/015-guias/spec.md`

## Summary

La spec 014 dejó la plataforma lista para sumar zonas: el mapa de zonas (`packages/contracts/zones.json`) es
la fuente única del reparto en CloudFront, los enlaces entre zonas, las Speculation Rules, el pipeline, el
enrutador local, el RUM y la tabla de rutas de «Cómo está hecho», y Terraform instancia el módulo
`nextjs-zone` por cada zona del mapa. La 015 incorpora la tercera zona con esa plataforma, como lo haría un
equipo nuevo:

1. **Una app nueva, `apps/guias`** (Next.js 16, mismo patrón que `apps/eventos`): índice `/guias` y seis
   guías estáticas `/guias/{región}` en español e inglés. Los textos propios de cada guía son datos tipados
   de la app (Zod) y «Lo mejor de la región» referencia el catálogo compartido por slug; una prueba exige que
   cada referencia exista y sea de la región. Las tarjetas son las del paquete de catálogo y «Agregar a Mi
   viaje» usa la interfaz HTTP de web (contrato `mi-viaje` v1) con un adaptador propio de la zona.
2. **Una entrada en el mapa de zonas** (`guias`: página `/guias`, API `/api/guias`, prefijo
   `/guias-static`, puerto 3103). Con ella el resto de la plataforma la sigue sola; solo se tocan los pocos
   lugares que todavía enumeran zonas a mano (opciones del despliegue manual, prueba de humo por zona,
   scripts de la raíz, ESLint y resumen de cobertura).
3. **El shell activa «Guías»** en el menú y en el pie (paquete compartido): por eso la primera publicación
   incluye web y eventos.
4. **Lanzamiento en una sola ejecución** (decisión del usuario): se fusiona el PR, la ejecución automática
   compila las tres zonas y espera la aprobación; mientras espera, un único `terraform apply` con `-target`
   crea la función de guías y su reparto (`routed_zones = ["eventos", "guias"]`); al aprobar, se publican las
   tres zonas. Entre el apply y la publicación, `/guias` responde el 503 «se está publicando» del marcador de
   posición del módulo.
5. **Demo de despliegue independiente**: un PR posterior agrega el aviso «Guía destacada» solo en
   `apps/guias`; el pipeline publica solo guías (v2); se restaura a v1 moviendo el alias y se vuelve a v2 con
   la misma operación. La evidencia queda en `evidencia.md`.

## Technical Context

**Language/Version**: TypeScript 5.9 (estricto), Node.js 24 (Lambda arm64), Bash para el pipeline, HCL
(Terraform ≥ 1.9).

**Primary Dependencies**: Next.js 16.4.6 (App Router, `output: 'standalone'`), React 19.3, next-intl 4.15,
Tailwind CSS 4.3, Zod 4.6, TanStack Query 5 (solo por el diálogo compartido), paquetes
`@viajacol/{shell,catalog,content,contracts,i18n,ui}`.

**Storage**: ninguno nuevo. El contenido es estático (datos tipados de la app y `@viajacol/content`); los
viajes siguen en la tabla de la zona web, a la que guías solo llega por la interfaz HTTP.

**Testing**: Vitest + Testing Library (modelo de guías, adaptador HTTP, contratos y validación del
contenido), Playwright + axe sobre el sitio compuesto (enrutador local de tres zonas), Lighthouse CI con
páginas de guías, `node --test` para los scripts del pipeline.

**Target Platform**: AWS us-east-2 (Lambda con Lambda Web Adapter, CloudFront, S3) detrás del Worker de
Cloudflare en `aisergio.dev/ViajaCol`.

**Project Type**: monorepo web (npm workspaces): una app por zona y paquetes compartidos.

**Performance Goals**: presupuestos de la constitución en las páginas de guías (Lighthouse ≥ 90 móvil, LCP
≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1); páginas estáticas servidas desde la caché de CloudFront.

**Constraints**: cero cambios en el código de producción de `apps/web` y `apps/eventos` (SC-008); sin
secretos, tablas ni permisos nuevos para la zona; comportamientos de CloudFront 11 → 15 de 25; costo
mensual < US$10 (RUM 10 → 15 métricas, unos US$1,50).

**Scale/Scope**: 14 páginas (2 índices y 12 guías), 6 regiones, unas 60 referencias al catálogo.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cómo lo cumple la 015 | Estado |
|---|---|---|
| I. Server-first | Índice y guías son Server Components estáticos (`generateStaticParams`, `dynamicParams = false`); el único cliente es el botón compartido «Agregar a Mi viaje» (isla) y los componentes del shell. | ✅ |
| II. MVVM con store compartido | No hay estado nuevo. Dónde vive: contenido estático (servidor) y referencias resueltas (derivado, `features/guides/model`). Quién lo cambia: nadie en tiempo de ejecución. El borrador sigue en el store compartido de Zustand del catálogo y los viajes en la zona web (remoto, por HTTP). El diálogo usa su ViewModel existente con el puerto `AddToTripDialogActions`. | ✅ |
| III. Pruebas primero | Pruebas antes del código para el modelo de guías, la validación del contenido, el adaptador HTTP y el contrato del mapa; E2E con axe para cada historia; cobertura ≥ 80 % en `model/` y `trips-http/` de la app. | ✅ |
| IV. Accesible, bilingüe y rápido | Todo texto propio existe en ES y EN (esquema Zod con los dos idiomas obligatorios y prueba de paridad de mensajes); español sin prefijo e inglés bajo `/en`; Lighthouse CI con dos páginas de guías. | ✅ |
| V. Seguro por defecto | La zona no tiene secreto de sesión ni tablas (mínimo privilegio: solo sus registros); sus rutas de operación no aceptan datos salvo el RUM, que valida con Zod y rechaza otros sitios; cabeceras de seguridad de la política de CloudFront. | ✅ |
| Restricciones (Terraform, costo, etiquetas) | Todo por Terraform con el módulo existente; etiqueta `Project=ViajaCol` heredada; costo dentro del tope; sin Lambda@Edge ni funciones avanzadas. | ✅ |
| Flujo (Spec Kit, PR, CI, aprobación) | Rama `015-guias`, PR con evidencia, checks requeridos y publicación solo desde `main` con aprobación de `production`. | ✅ |

**Desviación registrada**: el lanzamiento en una sola ejecución (FR-014) deja unos minutos de 503 en
`/guias` que el corte por fases de la 014 evitaba. Lo eligió el usuario; se documenta en ADR 0015 (sección
de la tercera zona) y en los «ajustes realizados» de la E3. No es una violación de la constitución.

**Re-check post-diseño (Phase 1)**: sin cambios; ningún artefacto de diseño agrega estado, secretos ni
dependencias nuevas.

## Project Structure

### Documentation (this feature)

```text
specs/015-guias/
├── plan.md              # Este archivo
├── research.md          # Decisiones D-01 a D-12
├── data-model.md        # Guía regional, referencia al catálogo, entrada del mapa
├── quickstart.md        # Validación local, CI, lanzamiento, demo y restauración
├── contracts/
│   ├── zona-guias.md    # Rutas de la zona, entrada del mapa y prueba de humo
│   └── contenido-guias.md  # Esquema del contenido y reglas de las referencias
├── checklists/requirements.md
├── tasks.md             # /speckit-tasks
└── evidencia.md         # Lanzamiento, demo y restauración en producción
```

### Source Code (repository root)

```text
apps/guias/                         # Zona nueva (equipo guías)
├── package.json                    # @viajacol/guias, puerto 3103
├── next.config.ts                  # basePath /ViajaCol, assetPrefix /ViajaCol/guias-static, ZONE=guias
├── messages/{es,en}.json           # Textos de interfaz propios (namespace guides)
├── src/
│   ├── app/
│   │   ├── layout.tsx · not-found.tsx · icon.svg
│   │   ├── [locale]/layout.tsx · not-found.tsx · error.tsx · [...rest]/page.tsx
│   │   ├── [locale]/guias/page.tsx            # Índice
│   │   ├── [locale]/guias/[region]/page.tsx   # Guía regional
│   │   └── api/guias/{health,rum,rutas}/route.ts
│   ├── content/guides.ts           # Textos propios ES/EN y referencias (datos tipados)
│   ├── features/guides/
│   │   ├── model/schema.ts · model/guides.ts (+ pruebas)
│   │   └── view/GuideIndex.tsx · GuideArticle.tsx · GuideHighlights.tsx
│   ├── features/trips-http/        # Adaptador del contrato mi-viaje v1 (copia propia de la zona)
│   ├── i18n/request.ts · proxy.ts · lib/image-loader.ts · global.d.ts · styles/globals.css
├── tests/contracts.test.ts · tests/server-only-stub.ts
└── vitest.config.ts · vitest.setup.ts · tsconfig.json · postcss.config.mjs

packages/contracts/zones.json       # + guias
packages/contracts/src/zones.ts     # + regla: un prefijo de recursos no empieza por la ruta de otra zona
packages/shell/src/features/navigation/model/sections.ts   # guias: active
packages/shell/src/components/layout/SiteFooter.tsx        # «Guías» como enlace
packages/i18n/messages/{es,en}.json # pie y «Cómo está hecho» con tres zonas

infra/live/variables.tf             # routed_zones = ["eventos", "guias"]
.github/workflows/deploy.yml        # opción guias en el despliegue manual
scripts/deploy/smoke.sh             # smoke_guias
package.json · eslint.config.mjs · scripts/dev/coverage-summary.mjs   # la tercera app
apps/web/e2e/{guias,navegacion,zonas,como-esta-hecho}.spec.ts         # pruebas del sitio compuesto
apps/web/lighthouserc.json          # dos páginas de guías

docs/guias/agregar-una-zona.md      # Guía de incorporación (gobernanza)
docs/adr/0015-… · docs/aprendizaje/microfrontends-por-zonas.md · docs/devtools/laboratorio-11-…
```

**Structure Decision**: una app más en `apps/` con el mismo esqueleto que `apps/eventos`, sin dominio de
servidor propio (no hay casos de uso ni repositorios: el contenido es estático). Las pruebas E2E del sitio
compuesto siguen viviendo en `apps/web/e2e` porque recorren todas las zonas detrás del enrutador local;
cambiar pruebas no cuenta como cambio de código de producción (SC-008).

## Complexity Tracking

Sin violaciones de la constitución que justificar.
