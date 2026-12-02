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

Despliegue #59 del 2026-12-01 (18:53, hora de Colombia): `dffb0ab`, versión 16 de Lambda. Publicó
juntas las specs 011 y 008 con el arreglo del paquete (PR #33): 231 MiB descomprimido de los 250 que
acepta Lambda. La prueba de humo pasó sus 14 pasos; el 13 revisa el póster, la lista y el GeoJSON.

| Comprobación | Resultado |
|---|---|
| Quickstart §2 (GeoJSON) | 200 con `application/geo+json` y 30 puntos |
| Páginas | `/mapa`, `/en/mapa`, `/sitios` y `/en/sitios` responden 200. El HTML de `/mapa` trae el póster (33 departamentos; 30 marcadores y 30 filas) y no menciona three |
| §3.1 | `/sitios` → «Caribe» → «Ver en el mapa» llega a `/mapa?region=caribe`, con 6 sitios de 30 |
| §3.2 (SC-002) | Con la página recién cargada: 15 archivos JS (188 KB), ninguno con código de three, y `window.__THREE__` no existe |
| §3.3 | Cartagena en la lista: su marcador queda elegido, la URL lleva `sitio=` y «Ver ficha» abre la ventana sobre el mapa. Escape vuelve al mapa con la selección |
| §3.4 (SC-004 y SC-005) | Al pulsar «Ver en 3D» bajan 3 fragmentos: 256 KiB con gzip (241 KiB en Brotli, que es lo que recibe el navegador; 961 KiB sin comprimir). Luego `window.__THREE__ = "187"`. Un clic en el marcador de Cabo de la Vela lo elige en la lista y en la URL |
| §3.5 | «Ver como lista» vuelve a `/sitios?region=caribe` |

SC-003 lo comprueba el E2E con axe en 2D y en 3D, en verde en el PR #33 (el mismo código publicado). En
producción, Lighthouse da accesibilidad 100 en todas las corridas.

### Lighthouse móvil en producción (SC-001)

Lighthouse 13.6 con limitación aplicada (`throttlingMethod: devtools`), Chrome local, una corrida por vez
con 15 s de pausa. Durante las mediciones la PC estaba entre el 50 y el 77 % de CPU por las otras sesiones
de trabajo.

| Medición | Página | Corridas | Mediana | LCP | TBT | CLS |
|---|---|---|---|---|---|---|
| 1.ª tanda | `/sitios` | 78 · 86 · 77 | 78 | 2,37–2,68 s | 412–659 ms | 0 |
| 1.ª tanda | `/mapa` | 81 · 76 · 80 | 80 | 2,29–2,50 s | 560–731 ms | 0–0,005 |
| 1.ª tanda | `/en/sitios` | 81 · 81 · 84 | 81 | 2,43–2,74 s | 415–514 ms | 0 |
| 1.ª tanda | `/en/mapa` | 78 · 77 · 83 | 78 | 2,22–2,32 s | 523–788 ms | 0 |
| Pareada (control) | `/sitios/valle-de-cocora` | 59 · 85 · 83 | 83 | 2,52–4,19 s | 363–683 ms | 0 |
| Pareada | `/sitios` | 77 · 88 · 84 | 84 | 2,53–2,63 s | 294–723 ms | 0 |
| Pareada | `/mapa` | 90 · 86 · 87 | 87 | 1,79–2,20 s | 363–419 ms | 0 |

- **El presupuesto no se cumple hoy en producción:** medianas de 78 a 87. El CLS cumple en todas las
  corridas. El LCP cumple en `/mapa` y `/en/mapa`; en `/sitios` y `/en/sitios` la mediana queda entre
  2,54 y 2,61 s.
- **No lo causa la 008:** en la tanda pareada, que alterna las páginas, `/sitios` (84) y `/mapa` (87)
  miden igual o mejor que la ficha de Cocora (83), que esta spec no toca. Esa ficha dio 91 en la tanda
  pareada de la spec 010, y su mediana era 96 en la versión 10: la PC está más cargada que entonces. En
  local, con la misma limitación, las cuatro páginas dieron medianas de 90 a 96.
- **De dónde sale el tiempo:**
  - El TBT es sobre todo la hidratación: el fragmento de React DOM ejecuta unos 1,2 s por corrida,
    como en las specs 009 y 010.
  - El LCP de `/sitios` es la foto de Monserrate. Tarda unos 1,35 s hasta el primer byte (red limitada
    y Lambda en Ohio) y otros 1,2 a 1,5 s hasta pintarse.
  - En `/mapa` el LCP es el párrafo de introducción.
  - La corrida de 59 de la ficha tardó 2,2 s hasta el primer byte.
- Prácticas recomendadas 92 en todas las corridas: la CSP bloquea la baliza de Cloudflare Web Analytics
  (spec 003). SEO 92, por el `robots.txt` de la raíz del dominio.
