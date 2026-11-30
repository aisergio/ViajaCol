# Implementation Plan: Recomendador con clima

**Branch**: `009-recomendador-clima` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

## Summary

Página `/recomendador` con un asistente de cuatro pasos (fecha, clima, gustos y días) cuyo ViewModel
guarda las respuestas en un `useReducer`. El clima llega de `GET /api/clima/{desde}/{dias}`, que pide a
Open-Meteo el pronóstico o el clima típico de los 42 lugares con coordenadas y lo deja en caché de
CloudFront. Una función pura del modelo ordena regiones y lugares; cada sugerencia usa el botón
«Agregar a Mi viaje» de la spec 007 y, con sesión, la acción `crearViaje` crea el viaje.

## Technical Context

- **Lenguaje y marco:** TypeScript, Next.js 16 (App Router), React 19 con React Compiler.
- **Dependencias:** TanStack Query 5 (ya está), Zod, next-intl; Open-Meteo sin llave.
- **Almacenamiento:** ninguno nuevo.
- **Pruebas:** Vitest (modelo, ViewModel, servicio del clima y ruta), Playwright + axe (E2E con la API
  del clima simulada en el navegador).
- **Plataforma:** Lambda detrás de CloudFront y del Worker; sin cambios de Terraform.
- **Metas:** SC-002 (Lighthouse móvil ≥ 90).

## Constitution Check

- **MVVM con store compartido:** vista sin reglas, ViewModel con `useReducer` y consultas, modelo puro. ✓
- **Pruebas primero:** el modelo y el ViewModel se prueban antes de la vista. ✓
- **Presupuesto de rendimiento:** página estática y cliente liviano. ✓
- **Accesibilidad AA:** foco por paso, anuncio de resultados, axe en E2E. ✓
- **Bilingüe:** mensajes en `es.json` y `en.json`. ✓

## Modelo de estado

| Estado | Tipo | Dónde vive | Dueño | Cambia por |
|---|---|---|---|---|
| Paso y preferencias | Local | `useReducer` en el ViewModel | El ViewModel | Acciones del reducer |
| Clima de los lugares | Remoto | TanStack Query (`climateQuery`) | `/api/clima` | Clave por fecha y días |
| Ediciones de fiestas | Remoto | TanStack Query (`editionsQuery`, spec 005) | `/api/fiestas` | Igual que el calendario |
| Hoy en Colombia | Derivado | `useNow` (spec 005) | El reloj | Al montar |
| Sugerencias | Derivado | `recommend()` del modelo | Nadie | Se calculan |

## Project Structure

```text
apps/web/src/
├── app/[locale]/recomendador/page.tsx          # Página estática con el catálogo
├── app/api/clima/[desde]/[dias]/route.ts       # Clima con caché de CloudFront
├── server/recommender/climate.ts               # Open-Meteo: pronóstico o clima típico por lugar
├── features/recommender/
│   ├── model/{recommend,climateQuery}.ts       # Función pura y servicio de cliente
│   ├── viewmodel/useRecommenderViewModel.ts    # useReducer + consultas + sugerencias
│   └── view/{Recommender,RecommenderResults}.tsx
apps/web/e2e/recomendador.spec.ts
scripts/deploy/smoke.sh                          # Nuevo paso: página y API del clima
```

## Fases

1. Servicio del clima y ruta, con pruebas.
2. Modelo `recommend()` con pruebas.
3. ViewModel con pruebas.
4. Vista, página, menú y enlace en «Mi viaje».
5. E2E, prueba de humo, Lighthouse local y evidencia.
