# Evidencia: spec 008 (mapa 3D de sitios)

## Pruebas automáticas (2026-11-30)

| Prueba | Resultado |
|---|---|
| TypeScript, ESLint y Prettier | Sin errores |
| Vitest en `apps/web` | 513 pruebas. Las nuevas: proyección y simplificación (8), datos generados y GeoJSON igual al catálogo y al clima de la 009 (7), modelo del mapa (7) y ViewModel (14) |
| Playwright + axe (`e2e/mapa.spec.ts`) | 10 pruebas: póster con 30 marcadores sin three (SC-002), lista → marcador → «Ver ficha» en la ventana, marcador → lista y recarga, Sitios → mapa → Sitios con la región, selección que se suelta con un filtro, sin resultados, 3D con clic sincronizado, sin WebGL, GeoJSON y inglés; axe en 2D y en 3D (SC-003) |
| Playwright de las páginas tocadas | `catalogo`, `navegacion`, `ventanas`, `idioma` y `accesibilidad`: 44 pasan. La de la vista previa para redes falla solo en local porque llama al puerto 3100 fijo (las pruebas corrieron en el 3130) |

- La primera corrida local con todos los trabajadores en paralelo agotó tiempos de espera contra un solo
  `next start`; con 2 trabajadores (como en CI) pasan todas.

## Build y peso

- `/es/mapa` y `/en/mapa` son estáticas (SSG).
- HTML de `/mapa` con gzip: 58 KB (el de `/sitios`, 50 KB): el póster suma unos 8 KB.
- Antes de pulsar «Ver en 3D»: `window.__THREE__` no existe y no se pide ningún fragmento del 3D
  (SC-002).
- Al pulsar: 3 fragmentos, 259 KB con gzip (962 KB sin comprimir); luego `window.__THREE__ = "187"`
  (SC-004, research D-01).

## Lighthouse móvil en local

Build de producción con `next start` en el puerto 3130, Lighthouse 13 con limitación aplicada
(`throttlingMethod: devtools`), como en las specs 004 a 009. En esta máquina los puntajes locales salen
por debajo de los públicos (spec 005).

| Página | Corridas | LCP | TBT | CLS |
|---|---|---|---|---|
| `/sitios` | pendiente | | | |
| `/mapa` | pendiente | | | |
| `/en/sitios` | pendiente | | | |
| `/en/mapa` | pendiente | | | |

## Producción (T040)

Pendiente del despliegue.
