# Evidencia: spec 011 (cómo está hecho)

## Pruebas automáticas (2026-11-30)

| Prueba | Resultado |
|---|---|
| TypeScript, ESLint y Prettier | Sin errores |
| Vitest en `apps/web` | 585 pruebas en 78 archivos, después de traer `main` con la spec 010. Las nuevas (66): dominio de Web Vitals (4), clasificador de rutas (8), `/api/rutas` (2), esquema, plantilla y EMF del RUM (19), cubeta de fichas (3), `/api/rum` (7), store (4), cola del RUM (9), reporter (4), panel (3) y tabla (3) |
| Playwright + axe (`e2e/como-esta-hecho.spec.ts`) | 8 pruebas: del pie a la página y el diagrama con teclado (US1), la tabla con los modos del build real (US2, SC-003), la API de rutas caída, el panel en vivo (US3), el beacon al ocultar la pestaña y los rechazos de `/api/rum` (US4), inglés en un teléfono sin desbordar y axe con capas y laboratorios abiertos (SC-002) |

## Build

- `/es/como-esta-hecho` y `/en/como-esta-hecho` son estáticas (●).
- `/api/rum` y `/api/rutas` son dinámicas (ƒ): leen el build y el registro en cada petición.
- La tabla de la página, leída de `/api/rutas` con `next start`, coincide con la salida de `next build`
  (SC-003): por ejemplo, `/[locale]/calendario` ISR de 3600 s, `/[locale]/sitios/[slug]` estática con 60
  páginas y `/[locale]/mi-viaje/[tripId]` dinámica.

## Lighthouse móvil en local

Build de producción con `next start`, Lighthouse 13 con limitación aplicada (`throttlingMethod: devtools`),
como en las specs 004 a 010.

| Medición | Página | Rendimiento | LCP | TBT | CLS | Accesibilidad |
|---|---|---|---|---|---|---|
| Primera (tabla al cargar) | `/como-esta-hecho` | 74 · 80 · 83 | 1,6–1,8 s | 644–1385 ms | 0 | 100 |
| Primera (tabla al cargar) | `/en/como-esta-hecho` | 74 · 81 · 83 | 1,7–2,0 s | 605–1185 ms | 0 | 100 |
| Con la tabla diferida | `/como-esta-hecho` | 87 · 88 | 1,6–1,7 s | 442–478 ms | 0 | 100 |
| Misma corrida, referencia | `/recomendador` (publicado, spec 009) | 86 · 88 | 1,4–1,5 s | 459–540 ms | 0 | 100 |
| **Final (chunk diferido)** | `/como-esta-hecho` | **97 · 97 · 95** | 1,3–1,5 s | 195–252 ms | 0 | 100 |
| **Final (chunk diferido)** | `/en/como-esta-hecho` | **97 · 95 · 96** | 1,3–1,4 s | 192–238 ms | 0 | 100 |

- La primera medición falló por el tiempo de bloqueo: la tabla pedía y dibujaba unas 45 filas al cargar.
- Segundo paso: la tabla se pide y se dibuja cuando se acerca a la pantalla (`IntersectionObserver`,
  600 px) y los laboratorios usan `content-visibility: auto`. Con la CPU del equipo al 76 % (Premiere y
  otras aplicaciones abiertas) dio 87–88, lo mismo que el recomendador publicado en la misma corrida.
- Paso final: el código de la tabla (TanStack Query, Zod y la vista) va en su propio chunk con
  `React.lazy`, que se descarga solo al acercarse. El JavaScript de la primera carga bajó de 733 KB a
  590 KB sin comprimir, menos que la portada (605 KB) y que el recomendador (761 KB). Las seis corridas
  cumplen todas las aserciones de la constitución (SC-001), con la CPU al 51 %.

## Prueba de humo

- Paso nuevo 12: las dos páginas responden 200, `/api/rutas` trae el calendario como ISR y `/api/rum`
  rechaza un envío inválido (400), uno de otro sitio (403) y uno de más de 4 KB (413). Ningún envío de la
  prueba es válido, así que no deja métricas falsas en CloudWatch.
- El acceso directo al origen pasa al paso 13.

## Despliegue #49 y el paquete de Lambda (2026-12-01)

- Terraform aplicado antes de aprobar: el tablero `viajacol-rum` (5 gráficas) y la consulta
  `viajacol/rum-por-ruta`. El plan solo traía además el `observability` del Worker, que aparece en cada
  plan sin efecto. Sin cambios de IAM.
- El despliegue #49 falló en «Publicar»: `UpdateFunctionCode` respondió *Unzipped size must be smaller
  than 262144000 bytes* (250 MiB). Producción no cambió: el paso 1 solo agrega estáticos y el alias `live`
  no se movió.
- Causa y arreglo (research D-10, ADR 0014, T019 y T020). El arreglo de `build-web.sh` (T020) llegó con
  el PR #33:

| Medida | Antes | Después |
|---|---|---|
| Mensajes que el layout manda a cada página | 31,4 KB | 8,0 KB |
| HTML pre-renderizados con `howBuilt` | 328 de 330 | 10 de 332 |
| Fotos en `public/public` dentro del paquete | 28 MiB | 0 |
| Paquete descomprimido (build local) | ~253 MiB | 188 MiB |
| Paquete descomprimido en el CI | más de 250 MiB (#49) | 231 MiB solo con `public` (#59); 203 MiB con los dos |

- Pruebas: Vitest 630 en 84 archivos (6 nuevas en `clientMessages.test.ts`, con la guardia); TypeScript,
  ESLint y Prettier sin errores; el build no registra `MISSING_MESSAGE` y las páginas envueltas siguen
  pre-renderizadas como estáticas.
- Playwright + axe, batería completa en el puerto 3120: 128 de 134 en verde. Las otras 6 no vienen del
  arreglo: dos de la cuenta esperan el puerto 3100 del CI; tres del mapa fallan solo con 4 workers en
  paralelo (WebGL por SwiftShader) y pasan solas; la cuarta («de la lista al mapa…») corre axe justo
  después de navegar, cuando Next deja el título vacío unos 300 ms mientras llega la metadata.

## Producción (T040, 2026-12-01)

- **Despliegues**, cada uno aprobado por el usuario:
  - #59 (`dffb0ab`, 18:54): specs 008 y 011 con el arreglo de `public` (PR #33). Paquete de 231 MiB.
  - #61 (`5033e16`, 19:46): mensajes del cliente por página (PR #35). Paquete de 203 MiB.
  - Las dos pruebas de humo pasaron. La del #61 cubrió los 14 pasos, entre ellos el 12 («cómo está hecho:
    página, rutas del build y RUM») y el 13 (mapa con su GeoJSON) (SC-006).
- **Quickstart §2:**
  - `/api/rutas` devuelve 43 rutas, las mismas plantillas que el build del #61 menos `/_not-found`, que la
    API deja fuera (SC-003). Los modos coinciden. Por ejemplo, `/[locale]/calendario` es ISR de 3600 s
    (el log del CI no imprime la columna de revalidación; la API la lee de `prerender-manifest.json`),
    `/[locale]/mi-viaje/[tripId]` es dinámica y «Cómo está hecho» y el mapa son estáticas.
  - La primera petición sale `Miss from cloudfront` y la segunda `Hit from cloudfront` (`Age: 1`).
  - El POST vacío a `/api/rum` responde 400.
- **Quickstart §3**, en el navegador integrado de Claude (sin `navigator.webdriver`, DNT ni GPC):
  - La página carga con el diagrama, y «CloudFront» se despliega con un clic.
  - El panel muestra el TTFB de la visita: 1,06 s («Mejorable»), en la primera visita tras publicar.
  - El envío sale a `POST /api/rum` y responde 204. Con el panel del navegador oculto la página no pinta,
    así que esa visita solo lleva TTFB.

### Lighthouse móvil público (SC-001)

Lighthouse 13.6, `throttlingMethod: devtools`, Chrome local, contra producción (`5033e16`), con 15 s de
pausa entre corridas y la CPU del PC entre 40 y 100 % por otras tareas. El recomendador publicado sirve de
referencia en la misma tanda.

| Página | Rendimiento | LCP | TBT | CLS | Accesibilidad |
|---|---|---|---|---|---|
| `/como-esta-hecho` | 87 · 88 · 91 | 2,38–2,54 s | 229–328 ms | 0 | 100 |
| `/en/como-esta-hecho` | 88 · 84 · 81 | 2,10–2,49 s | 368–591 ms | 0 | 100 |
| `/recomendador` (referencia, spec 009) | 85 · 85 | 2,24–2,39 s | 415–437 ms | 0 | 100 |

- CLS cumple en todas (0), y el LCP queda en 2,5 s o menos en 5 de las 6 corridas (2,54 s en una).
- El rendimiento queda entre 81 y 91, a la par de la referencia, que en local da 91–94. En local, la
  misma página dio 95–97 (sección «Lighthouse móvil en local»). Lo que separa las dos mediciones es la red
  limitada de Lighthouse sobre el HTML y el JavaScript reales, y la CPU cargada, que sube el TBT. Es lo
  mismo que pasó con el recomendador (spec 009) y la portada (spec 010).
- Accesibilidad 100 en todas las corridas (SC-002 en producción).
- Buenas prácticas y SEO dan 92 en todo el sitio, también en la referencia, por dos causas ajenas a la
  spec:
  - Cloudflare inyecta su beacon de Web Analytics (`static.cloudflareinsights.com`), la CSP del sitio lo
    bloquea y queda un error en la consola;
  - `aisergio.dev/robots.txt`, en la raíz del dominio y fuera de la app, responde 522.
- Una corrida en español falló con `NO_NAVSTART` cuando la CPU estaba al 100 %, y se repitió al final.

## Pendiente (T040)

- Métricas en CloudWatch (SC-004 y SC-005): la sesión de AWS del PC venció; hay que volver a entrar.
