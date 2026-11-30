# Implementation Plan: Cómo está hecho

**Branch**: `011-como-esta-hecho` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

## Summary

Página estática `/como-esta-hecho` con el diagrama de capas (servidor, sin JavaScript), la tabla de modos de
renderizado (isla de cliente que pide `GET /api/rutas`, que lee los manifiestos del build), el panel de
métricas de la visita (isla de cliente sobre un store de Zustand) y seis laboratorios de DevTools. En el
layout, un reporter con `useReportWebVitals` llena el store y envía un beacon a `POST /api/rum`, que valida
y escribe una línea EMF; CloudWatch extrae las métricas y un tablero de Terraform muestra el p75.

## Technical Context

- **Lenguaje y marco:** TypeScript, Next.js 16 (App Router), React 19 con React Compiler.
- **Dependencias:** ninguna nueva (Zustand, TanStack Query, Zod y next-intl ya están; web-vitals viene con
  Next.js).
- **Almacenamiento:** ninguno; las métricas van al registro de la función (EMF).
- **Pruebas:** Vitest (clasificador de rutas, ruta `/api/rutas`, esquema y EMF del RUM, límite por
  instancia, ruta `/api/rum`, store, cola y ViewModels) y Playwright + axe.
- **Plataforma:** sin permisos nuevos; Terraform agrega el tablero. `build-web.sh` copia
  `route-bundle-stats.json` al paquete de Lambda.
- **Metas:** SC-001 (Lighthouse móvil ≥ 90) y SC-004 (métricas en CloudWatch en menos de 5 minutos).

## Constitution Check

- **Server-first:** diagrama y laboratorios en el servidor; dos islas pequeñas. ✓
- **MVVM con store compartido:** reporter y panel con ViewModels; el store compartido es Zustand. ✓
- **Pruebas primero:** clasificador, RUM, store y ViewModels con pruebas antes de la vista. ✓
- **Seguro por defecto:** Zod, tamaño, mismo origen y límite en `/api/rum`; sin datos personales. ✓
- **Costo:** 5 métricas gratuitas; peor caso acotado (research D-05). ✓
- **Bilingüe y accesible:** mensajes en `es.json` y `en.json`; axe en E2E. ✓

## Modelo de estado

| Estado | Tipo | Dónde vive | Dueño | Cambia por |
|---|---|---|---|---|
| Métricas de la visita | Global compartido | Store `useVitalsStore` (Zustand, sin persistencia) | El reporter | `useReportWebVitals` |
| Cola del RUM | Local del reporter | `createRumQueue()` en el ViewModel | El reporter | Métricas nuevas; se vacía al enviar |
| Rutas del build | Remoto | TanStack Query (`routeModesQuery`) | `/api/rutas` | Cada publicación |
| Capa desplegada | Local del navegador | `<details>` | El usuario | Clic o teclado |
| Calificación de cada métrica | Derivado | `rateMetric()` | Nadie | Se calcula |

## Project Structure

```text
apps/web/src/
├── app/[locale]/como-esta-hecho/page.tsx          # Página estática
├── app/api/rutas/route.ts                         # Modos de renderizado desde el build
├── app/api/rum/route.ts                           # RUM → línea EMF
├── domain/web-vitals.ts                           # Nombres, umbrales y calificación
├── server/route-modes/routeModes.ts                     # Lee y clasifica los manifiestos
├── server/rum/{rum,throttle}.ts                   # Esquema, plantilla de ruta, EMF y límite
├── features/web-vitals/
│   ├── model/{vitalsStore,rumQueue}.ts            # Store compartido y cola del envío
│   ├── viewmodel/{useWebVitalsReporter,useLiveVitalsViewModel}.ts
│   └── view/{WebVitalsReporter,LiveVitals}.tsx
├── features/route-modes/
│   ├── model/routeModesQuery.ts
│   ├── viewmodel/useRouteModesViewModel.ts
│   └── view/RouteModesTable.tsx
└── components/how-built/{ArchitectureDiagram,DevToolsLabs}.tsx
apps/web/e2e/como-esta-hecho.spec.ts
infra/live/rum.tf                                   # Tablero de CloudWatch
scripts/deploy/{build-web,smoke}.sh
```

## Fases

1. Clasificador de rutas y `/api/rutas`, con pruebas.
2. RUM del servidor (esquema, plantilla, EMF, límite) y `/api/rum`, con pruebas.
3. Store, cola y ViewModels del cliente, con pruebas.
4. Vista, página, pie de página y mensajes.
5. Tablero en Terraform, prueba de humo, E2E, Lighthouse local y evidencia.
