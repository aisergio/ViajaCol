# Evidencia: spec 010 (portada personalizada)

## Pruebas automáticas (2026-11-30)

| Prueba | Resultado |
|---|---|
| TypeScript y ESLint | Sin errores |
| Vitest en `apps/web` | 519 pruebas en 67 archivos. Las 42 nuevas: dominio del próximo viaje (5), caso de uso (2), ruta `/api/mi-viaje/proximo` (4), modelo del cliente (22: fiestas en las fechas, modo de la portada, novedades y consulta) y ViewModels (9) |
| Playwright + axe (`e2e/portada.spec.ts`) | 8 pruebas: HTML igual para todos y cacheable (SC-001), anónimo sin peticiones (SC-003), borrador sin cuenta, sesión con viaje y fiestas (SC-005), sin viajes y API caída, sesión vencida, novedades e inglés; axe en los estados anónimo, con borrador y con sesión (SC-004) |
| Playwright completo (en local, puerto 3110) | 113 de 116. Las 3 restantes tienen fijo `localhost:3100` (la vista previa para redes y «Entrar»/«Salir»): en local corrí en el 3110 para no chocar con las otras sesiones. En CI corren en el 3100 |

- axe con sesión revisa el contenido principal (`#contenido`). El botón del menú de cuenta del
  encabezado (spec 006) tiene un hallazgo propio, `label-content-name-mismatch`: su texto visible
  (inicial + nombre) no está dentro de su `aria-label`. Queda como pendiente fuera de esta spec.

## Build

- `/es` y `/en` siguen siendo estáticas (`●`, SSG).
- `/api/mi-viaje/proximo` es dinámica (`ƒ`): nunca se genera en el build.

## Lighthouse móvil en local

Build de producción con `next start`, Lighthouse 13.6 con limitación aplicada
(`throttlingMethod: devtools`), como en las specs 004 a 009. En esta máquina los puntajes locales salen
por debajo de los públicos (spec 005).

| Página | Medición | Corridas | Mediana | LCP | TBT | CLS |
|---|---|---|---|---|---|---|
| `/` | Primera (enlaces con `Link`) | 86 · 90 · 91 | 90 | 1,8–2,0 s | 339–475 ms | 0 |
| `/en` | Primera (enlaces con `Link`) | 90 · 87 · 87 | 87 | 1,9–2,0 s | 367–489 ms | 0 |
| `/` | Con `IntentLink` | 97 · 86 · 94 | **94** | 1,8–2,2 s | 185–431 ms | 0 |
| `/en` | Con `IntentLink` | 91 · 91 · 92 | **91** | 1,9–2,0 s | 324–370 ms | 0 |

- **Primera medición:** el inglés quedó en 87. Los enlaces nuevos de la franja precargaban el
  recomendador y el calendario al acercarse a la pantalla, y con eso bajaba su JavaScript (20 scripts
  en la portada). Con `IntentLink` (research D-06) quedan 18 y las dos portadas cumplen SC-002, con las
  aserciones del CI (`lhci autorun` terminó sin errores).
- La portada anónima no pide `/api/mi-viaje/proximo` ni `/api/fiestas` en ninguna corrida (SC-003).
- El trozo de TanStack Query que aún se descarga en la portada no viene de esta spec. Lo trae la
  precarga de «Explorar sitios» y «Ver fiestas por mes», los botones de la foto principal: sus páginas
  usan «Agregar a Mi viaje».
- Accesibilidad 100, prácticas recomendadas 100 y SEO 92 (el `robots.txt` de la raíz, como en la
  spec 004).

## Capturas

Franja «Para ti» con sesión simulada (viaje del 20 al 27 de diciembre, dos fiestas en las fechas), en
el teléfono (412 px) y en el escritorio (1280 px), más la versión anónima. Se generaron con Playwright
contra `next start`, con las API simuladas:

- [Con sesión, en el teléfono](evidencia/franja-con-sesion-movil.jpg)
- [Con sesión, en el escritorio](evidencia/franja-con-sesion-escritorio.jpg)
- [Sin sesión ni borrador, en el teléfono](evidencia/franja-anonima-movil.jpg)

## Prueba de humo

- Paso nuevo 11: la portada responde con `s-maxage` (sin `private` ni `no-store`) y su HTML trae la
  franja «Para ti»; `/api/mi-viaje/proximo` sin sesión responde 401 con `private, no-store`.
- El acceso directo al origen pasa a ser el paso 12.

## Producción (T040, 2026-11-30)

### Despliegue

- PR #27 fusionado con squash como `4186432`.
- Despliegue #44 (run 46507037859), aprobado por el responsable: publicó la versión 15 de la función
  (antes: 14, `92b1f3a`).
- La prueba de humo pasó los 12 pasos, incluido el nuevo: «✓ portada personalizada: HTML cacheable y
  API privada».

### Quickstart §2: la portada sigue en la caché (SC-001)

| Página | 1.ª petición | 2.ª petición | `Cache-Control` | HTML comprimido |
|---|---|---|---|---|
| `/` | `x-cache: Miss from cloudfront` | `Hit from cloudfront`, `Age: 1` | `s-maxage=31536000` | 49,5 KB (antes 47,3 KB) |
| `/en` | `Miss from cloudfront` | `Hit from cloudfront`, `Age: 1` | `s-maxage=31536000` | 49,0 KB |

- El HTML trae la franja en su estado sin sesión («Para ti» / «For you», «Tu próximo viaje» / «Your
  next trip») y ningún dato personal.
- `x-nextjs-cache: HIT`: Lambda la sirve prerenderizada cuando CloudFront no la tiene.

### Quickstart §3: la API es privada (FR-005)

- `GET /api/mi-viaje/proximo` sin sesión, con o sin la cookie indicadora, responde:
  - `401 {"error":"sin-sesion"}`;
  - `Cache-Control: private, no-store`;
  - `Set-Cookie: viajacol.con_sesion=; Path=/ViajaCol; SameSite=Lax; Max-Age=0; Secure`.
- CloudFront la marca `x-cache: Error from cloudfront`: no guarda la respuesta.

### Quickstart §4: la franja con sesión (T041)

- Con datos simulados está cubierta por el E2E y las capturas.
- **Con la cuenta real (2026-12-01):** el responsable abrió la portada con su sesión y un viaje futuro.
  Revisó el resumen del viaje, la cuenta regresiva y la tarjeta «Fiestas en tus fechas», y confirmó que
  la franja se ve bien.
- Fue una revisión manual y no tiene capturas, para no subir datos de su cuenta al repositorio.

### Lighthouse móvil público (SC-002)

Lighthouse 13.6 con limitación aplicada (`devtools`), desde esta PC. Durante las mediciones la PC estaba
al 49–51 % de CPU por las otras sesiones de trabajo, con más de 150 procesos de Node y Chrome.

| Medición | Página | Corridas | Mediana | LCP | TBT | CLS |
|---|---|---|---|---|---|---|
| 1.ª tanda | `/` | 81 · 74 · 84 | 81 | 2,97–3,41 s | 325–465 ms | 0 |
| 1.ª tanda | `/en` | 87 · 89 · 87 | 87 | 2,83–3,18 s | 212–245 ms | 0 |
| Pareada (alternando) | `/` | 85 · 80 · 79 | 80 | 2,67–3,23 s | 420–437 ms | 0 |
| Pareada (alternando) | `/en` | 84 · 84 · 86 | 84 | 3,09–3,27 s | 251–317 ms | 0 |
| Pareada (control) | `/sitios/valle-de-cocora` | 92 · 91 (una corrida falló) | 91 | 2,30–2,34 s | 226–231 ms | 0 |

- Accesibilidad 100, prácticas recomendadas 92 (la CSP bloquea la baliza de Cloudflare, spec 004) y
  SEO 92 en todas las corridas de la portada.
- **El presupuesto no se cumple hoy en producción:** mediana de 80 a 87 y LCP de unos 3 s.
- **La página de control también bajó:** la ficha de Cocora, que esta spec no toca, dio 91 (y 68 con un
  arranque en frío de Lambda), frente a su mediana de 96 en la versión 10.
- **Por qué el LCP de la portada es de unos 3 s:** el desglose del LCP muestra unos 1,3 s hasta el
  primer byte (conexión limitada y Lambda en Ohio) y 1,6 s de descarga de la foto principal. Esa foto es
  la variante de 480 px, de unos 25 KB, y baja al mismo tiempo que unos 250 KB de JavaScript por la red
  limitada. En la ficha, el LCP es la imagen difuminada y no espera la foto.

### A/B local: la 010 no empeora la portada

Para separar el efecto de la spec del de la carga de la PC, se compiló la portada de `92b1f3a` («antes»,
sin la franja) y la actual («después»). Se midieron una tras otra con `next start` en el puerto 3110,
5 corridas cada una, a las 22:30.

| Variante | `/` corridas | Mediana | LCP | `/en` corridas | Mediana | LCP |
|---|---|---|---|---|---|---|
| Antes | 88 · 91 · 82 · 95 · 85 | 88 | 1,89–2,04 s | 58 · 93 · 84 · 89 · 90 | 89 | 1,96–4,43 s |
| Después | 87 · 87 · 87 · 89 · 88 | 87 | 1,85–1,92 s | 81 · 90 · 91 · 90 · 86 | 90 | 1,84–2,02 s |

- Las medianas se mueven un punto en cada sentido y el LCP es el mismo: la diferencia está dentro del
  ruido.
- Con la PC así de cargada, la portada mide entre 87 y 90 en local con o sin la spec. A las 15:15, con
  menos carga, la misma compilación dio 94 y 91.
- La distancia frente a la mediana de 92 de la versión 8 no la explica esta spec. Las causas que se ven
  en los reportes son anteriores a ella:
  - el JavaScript de la portada (unos 250 KB) compite con la foto por la red;
  - la precarga de «Explorar sitios» y «Ver fiestas por mes» baja TanStack Query (13 KB);
  - el TBT del encabezado.

  Queda como pendiente aparte.
