# Evidencia: spec 008 (mapa 3D de sitios)

## Pruebas automáticas (2026-11-30)

| Prueba | Resultado |
|---|---|
| TypeScript, ESLint y Prettier | Sin errores |
| Vitest en `apps/web` | 513 pruebas (624 después de traer las specs 010 y 011 de `main`). Las nuevas: proyección y simplificación (8), datos generados y GeoJSON igual al catálogo y al clima de la 009 (7), modelo del mapa (7) y ViewModel (14) |
| Playwright + axe (`e2e/mapa.spec.ts`) | 10 pruebas: póster con 30 marcadores sin three (SC-002), lista → marcador → «Ver ficha» en la ventana, marcador → lista y recarga, Sitios → mapa → Sitios con la región, selección que se suelta con un filtro, sin resultados, 3D con clic sincronizado, sin WebGL, GeoJSON y inglés; axe en 2D y en 3D (SC-003) |
| Playwright de las páginas tocadas | `catalogo`, `navegacion`, `ventanas`, `idioma` y `accesibilidad`: 44 pasan. La de la vista previa para redes falla solo en local porque llama al puerto 3100 fijo (las pruebas corrieron en el 3130) |

- Con todo `main` en paralelo, una prueba del calendario (spec 005) falló una vez por tiempo y pasó 3 de 3
  sola: depende de la carga de la máquina, no del mapa.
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

| Página | Corridas (mediana) | LCP | TBT | CLS |
|---|---|---|---|---|
| `/sitios` | 90 · 96 · 96 (96) | 1,6–2,0 s | 201–337 ms | 0 |
| `/mapa` | 89 · 96 · 94 (94) | 1,3–1,4 s | 214–435 ms | 0 |
| `/en/sitios` | 85 · 91 · 91 (91) | 1,8–2,5 s | 309–458 ms | 0 |
| `/en/mapa` | 96 · 90 · 90 (90) | 1,3–1,5 s | 236–405 ms | 0 |

- Accesibilidad 100 y buenas prácticas 100 en las 12 corridas; SEO 91–92 (el `robots.txt` de la raíz
  del dominio, como en las specs anteriores). Las aserciones de `lighthouserc.json` pasan (SC-001).
- En `/mapa` el LCP es texto (el párrafo de introducción): el póster es SVG en línea y no compite.
- Casi todo el tiempo de bloqueo es el fragmento común de React y Next, el mismo en las dos páginas.
- Una primera medición, con los enlaces nuevos precargando la otra página al entrar en pantalla, dio
  `/sitios` 93 · 85 · 89 y `/mapa` 88 · 92 · 91: ahora usan `IntentLink` (spec 010, D-06).

## Capturas

| Escritorio, 2D con un sitio elegido | Escritorio, 3D con el Caribe | Celular, 2D |
|---|---|---|
| ![Mapa 2D](evidencia/mapa-2d-escritorio.jpg) | ![Mapa 3D](evidencia/mapa-3d-escritorio.jpg) | ![Mapa en el celular](evidencia/mapa-2d-celular.jpg) |

## Producción (T040)

Pendiente del despliegue.
