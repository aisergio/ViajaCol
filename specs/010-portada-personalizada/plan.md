# Implementation Plan: Portada personalizada

**Branch**: `010-portada-personalizada` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

## Summary

La portada sigue como HTML estático en la caché de CloudFront y suma una franja «Para ti» con dos
tarjetas, «Tu próximo viaje» y «Fiestas en tus fechas». El HTML trae las invitaciones. Una puerta de
cliente mínima mira la cookie indicadora de sesión y el borrador local, y solo entonces carga diferido
el bloque personal. Con sesión, ese bloque pide el resumen del próximo viaje a `GET /api/mi-viaje/proximo`
(privado, sin caché) y cruza sus fechas con las ediciones de `editionsQuery`. Sin sesión, muestra el
borrador. Las noticias se marcan con «Nuevo» desde la última visita mediante un store compartido.

## Technical Context

- **Lenguaje y marco:** TypeScript, Next.js 16 (App Router), React 19 con React Compiler.
- **Dependencias:** las que ya existen (TanStack Query 5, Zustand 5, Zod, next-intl). Nada nuevo.
- **Almacenamiento:** ninguno nuevo; lee la tabla `trips` (spec 007) y la de ediciones (spec 005).
- **Pruebas:** Vitest (dominio, caso de uso, ruta, modelo, ViewModels y store), Playwright + axe (E2E con
  las API simuladas en el navegador).
- **Plataforma:** Lambda detrás de CloudFront y del Worker; sin cambios de Terraform.
- **Metas:** SC-001 (portada cacheable) y SC-002 (Lighthouse móvil ≥ 90 en ES y EN).

## Constitution Check

- **I. Server-first:** la portada sigue en RSC y estática; el cliente solo lleva la puerta y, para
  quien lo necesita, el bloque diferido. Lo personal llega en `<Suspense>`, del lado del cliente
  (ajuste documentado en research D-01). ✓
- **II. MVVM con store compartido:**
  - la vista no tiene reglas;
  - `usePersonalHomeViewModel` y `useNewsViewModel` son la única puerta al modelo;
  - el modelo son funciones puras, consultas y stores compartidos (borrador, cuenta y novedades). ✓
- **III. Pruebas primero:** dominio, caso de uso, ruta, modelo, store y ViewModels antes de la vista;
  E2E con axe por historia. ✓
- **IV. Accesible, bilingüe y rápido:** `aria-busy` en carga, teclado, ES/EN, CLS por diseño
  (research D-06). ✓
- **V. Seguro por defecto:** la ruta verifica la sesión dentro de sí misma; el `sub` sale de la sesión;
  `private, no-store`; respuesta mínima. ✓

## Modelo de estado

Ver research D-07.

## Project Structure

```text
apps/web/src/
├── app/[locale]/page.tsx                         # Franja «Para ti» + marcas de novedades
├── app/api/mi-viaje/proximo/route.ts             # Resumen del próximo viaje (privado)
├── domain/trip.ts                                # pickNextTrip(), summarizeTrip()
├── server/application/trips/use-cases.ts         # nextTripSummary()
├── components/catalog/{CatalogCard,CatalogGrid}.tsx  # Prop opcional `badge`
└── features/personal-home/
    ├── model/{nextTripQuery,festivalsInDates,homeMode,newsSeen}.ts
    ├── viewmodel/{usePersonalHomeViewModel,useNewsViewModel}.ts
    └── view/{PersonalHome,PersonalSections,PersonalCard,TripCard,FestivalsCard,PersonalInvites,NewsMarks}.tsx
apps/web/e2e/portada.spec.ts
packages/i18n/messages/{es,en}.json               # home.personal.*, home.news.*
scripts/deploy/smoke.sh                           # Paso nuevo: portada cacheable y API privada
docs/adr/0012-portada-personalizada-con-islas-de-cliente.md
```

## Fases

1. Dominio y caso de uso del próximo viaje, con pruebas; ruta `/api/mi-viaje/proximo` con pruebas.
2. Modelo del cliente (consulta, fiestas en las fechas, modo, novedades), con pruebas.
3. ViewModels con pruebas.
4. Vistas, portada y mensajes.
5. E2E + axe, prueba de humo, Lighthouse local, ADR y evidencia.
