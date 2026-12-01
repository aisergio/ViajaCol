# Implementation Plan: Mapa 3D de sitios

**Branch**: `008-mapa-3d` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

## Summary

Página estática `/mapa` con un póster 2D en SVG (los 33 departamentos de Natural Earth, coloreados por
región) y los 30 sitios del catálogo como marcadores, junto a la lista de sitios. Un ViewModel une los
filtros de Sitios (`?region=&q=`, nuqs), la selección (`?sitio=`) y el estado de la vista (2D, cargando,
3D). «Ver en 3D» importa con `next/dynamic` un componente de React Three Fiber que extruye los mismos
departamentos y pinta los marcadores; ese fragmento solo se descarga al pulsar el botón. Un script
genera, desde Natural Earth y el catálogo, los contornos simplificados y el GeoJSON de los sitios.

## Technical Context

- **Lenguaje y marco:** TypeScript, Next.js 16 (App Router), React 19 con React Compiler.
- **Dependencias nuevas:** `three` 0.187 y `@react-three/fiber` 9.8 (solo en el fragmento 3D),
  `@types/three` (desarrollo). El script no usa dependencias: proyecta y simplifica por su cuenta.
- **Datos:** `packages/content/data/geo/departamentos.json` (generado, en el repositorio) y
  `apps/web/public/geo/sitios.geojson` (generado, servido por la app).
- **Pruebas:** Vitest (proyección, datos generados, modelo y ViewModel), Playwright + axe (2D, 3D con
  SwiftShader, sincronización con Sitios).
- **Plataforma:** sin cambios de Terraform ni de CSP: todo sale del mismo origen.
- **Metas:** SC-001 (Lighthouse móvil ≥ 90 en `/sitios` y `/mapa`), SC-002 (nada del 3D antes de pedirlo).

## Constitution Check

- **Server-first:** la página y el póster se dibujan en el servidor; el cliente solo agrega filtros,
  selección y el 3D a pedido. ✓
- **MVVM con store compartido:** vista sin reglas, ViewModel `useSiteMapViewModel`, modelo puro
  (`siteMap.ts`). ✓
- **Pruebas primero:** modelo y ViewModel se prueban antes de la vista. ✓
- **Accesible, bilingüe y rápido:** todo con teclado por los filtros y la lista, axe en 2D y 3D, el 3D
  diferido y con alternativa 2D (principio IV). ✓
- **Seguro por defecto:** sin rutas nuevas con entrada del usuario; sin dominios nuevos en la CSP. ✓

## Modelo de estado

| Estado | Tipo | Dónde vive | Dueño | Cambia por |
|---|---|---|---|---|
| Región y texto | Global por URL | `?region=&q=` (nuqs, los mismos de Sitios) | El ViewModel | Filtros, departamento en 3D |
| Sitio elegido | Global por URL | `?sitio=` (nuqs, reemplaza la entrada) | El ViewModel | Lista, marcador 2D o 3D |
| Vista (2D, cargando, 3D, sin WebGL, error) | Local | `useState` en el ViewModel | El ViewModel | «Ver en 3D», «Ver en 2D», fallas |
| Marcador bajo el puntero | Local | `useState` del componente 3D | La vista 3D | Puntero |
| Sitios visibles, marcadores y enlaces | Derivado | Funciones del modelo | Nadie | Se calculan |

La vista no va a la URL a propósito: abrir un enlace con «3D» descargaría la librería sin que nadie la
pidiera (FR-006).

## Project Structure

```text
scripts/geo/build-map.ts                              # Natural Earth + catálogo → datos del mapa
packages/content/data/geo/departamentos.json          # Generado: 33 departamentos proyectados
apps/web/public/geo/sitios.geojson                    # Generado: 30 sitios (RFC 7946)
apps/web/src/
├── app/[locale]/mapa/page.tsx                        # Página estática
├── features/site-map/
│   ├── model/{projection,geojson,siteMap,mapSites}.ts  # Proyección, GeoJSON, marcadores, enlaces
│   ├── viewmodel/useSiteMapViewModel.ts              # Filtros + selección + vista
│   └── view/{MapPoster,PinsLayer,SiteList,SiteMapLayout,SiteMapSection,SiteMap3D}.tsx
├── features/catalog-filters/view/FilterableCatalog.tsx  # «Ver en el mapa» con los filtros
apps/web/e2e/mapa.spec.ts
scripts/deploy/smoke.sh                               # Nuevo paso: la página y el GeoJSON
```

## Fases

1. Script y datos generados, con pruebas de los datos.
2. Modelo con pruebas.
3. ViewModel con pruebas.
4. Vista 2D, página, enlaces, mensajes y créditos.
5. Vista 3D diferida.
6. E2E, prueba de humo, Lighthouse local, ADR y evidencia.
