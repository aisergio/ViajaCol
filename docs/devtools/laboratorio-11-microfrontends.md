# Laboratorio 11: microfrontends en la red

**Objetivo:** ver en Chrome DevTools que el sitio son tres aplicaciones (zonas: web, eventos y guías) que
se publican por separado, cómo se reparten y cómo se esconde la recarga entre ellas (specs 014 y 015).

**Dónde:** `https://aisergio.dev/ViajaCol` o el sitio compuesto en local (`npm run start:zones`,
`http://localhost:3030/ViajaCol`).

**Probado:** el 8 de diciembre de 2026 en el sitio publicado, con Edge 159 y DevTools en español. Las
capturas son de esa prueba; entre paréntesis va el nombre de cada opción en las DevTools en inglés.

## Preparación

- Abre DevTools > **Red** (Network) y marca **Conservar registro** (Preserve log).
- Agrega tres columnas: clic derecho en los títulos > **Encabezados de respuesta** (Response Headers) >
  **Administrar columnas de encabezado…** (Manage Header Columns…) > **Agregar encabezado personalizado…**
  (Add custom header…): `x-viajacol-zone`, `x-cache` y `cf-cache-status`. Con el mismo menú activa
  **Ruta de acceso** (Path). La columna **Iniciador** (Initiator) ya viene visible.

## Pasos

1. **Un documento por zona.**
   - En la portada, filtra por **Documento** (Doc).
   - Deja el puntero un segundo sobre «Fiestas» en el menú y pulsa; en fiestas, haz lo mismo con «Guías».
   - Cada documento trae su zona en `x-viajacol-zone`: `web`, `eventos` y `guias`. Antes de fiestas y de
     guías aparece una fila de tipo `prefetch` cuyo iniciador es la página anterior, y el documento llega
     de «(prefetch cache)» (en Chrome, en la columna Tamaño; en Edge, en «Completado por»).

   ![Documentos de la portada, fiestas y guías con su zona y su precarga](img/lab11-documentos.png)

2. **Un prefijo de recursos por zona.**
   - En fiestas, filtra por **JS**, recarga con F5 y escribe `eventos-static` en el filtro; repite en
     guías con `guias-static` y en la portada con `/_next/`.
   - Los scripts de la portada salen de `/ViajaCol/_next/static/…`; los de fiestas, de
     `/ViajaCol/eventos-static/_next/static/…`, y los de guías, de `/ViajaCol/guias-static/_next/static/…`.
     El **Iniciador** dice qué documento los pidió (`fiestas:4` es la línea 4 del HTML de fiestas).
   - En «Encabezados» de un script: `cache-control: public, max-age=31536000, immutable`,
     `x-amz-version-id` y `cf-cache-status: HIT`. Salen de S3 por CloudFront y Cloudflare los guarda;
     `x-cache` conserva lo que dijo CloudFront la primera vez (`Miss`), y no traen `x-viajacol-zone`
     porque no pasan por la Lambda de ninguna zona.
   - Con el filtro `woff2` en guías o en fiestas, mira de qué prefijo sale cada fuente. Así apareció un
     defecto real al preparar este laboratorio (captura del 8 de diciembre a las 20:32): el CSS en línea
     (`guias:5`) pedía Inter latín, la fuente del texto, con el prefijo de web
     (`/ViajaCol/_next/static/media/5f70…woff2`), y CloudFront respondía 403 porque el build de web de
     entonces (`0658149`) no tenía ese archivo. La precarga (`guias:1`) sí pedía la fuente con el prefijo
     de la zona, pero con otra URL el navegador no la aprovecha; con `font-display: optional`, guías y
     fiestas mostraban el texto con la fuente de respaldo.
   - La causa está en Next.js 16: con `experimental.inlineCss`, Turbopack escribe las `url()` del CSS con
     el `basePath` pero sin el `assetPrefix`. El [PR #60](https://github.com/aisergio/ViajaCol/pull/60)
     compila eventos y guías en dos fases y corrige esas `url()` antes de generar el HTML.
   - Qué verás hoy: si en guías o en fiestas la fuente sale de `/ViajaCol/_next/static/media/`, la
     corrección aún no está publicada, y responde 200 solo porque web, desde que se publicó con `4a8ff59`,
     tiene un archivo con el mismo nombre (el nombre sale del contenido de la fuente). Con la corrección
     publicada, sale de `/ViajaCol/guias-static/_next/static/media/` (o de `eventos-static` en fiestas) con
     200, y cada fuente se descarga una sola vez.

   ![Fuentes de guías el 8 de diciembre a las 20:32: prefijo de la zona y prefijo de web con 403](img/lab11-fuentes.png)

3. **Dentro de una zona no hay documento nuevo.**
   - Filtra por **Documento** y, con Ctrl + clic, también por **Fetch/XHR**.
   - En fiestas, abre una fiesta: Network muestra peticiones `fetch` con `rsc: 1` y zona `eventos`
     (navegación suave) y la fiesta en ventana, sin documento nuevo. En guías pasa lo mismo al abrir una
     región: `caribe?_rsc=…`, zona `guias`, iniciada por un script de `/ViajaCol/guias-static/`.
   - En cambio, al pasar a otra zona sí aparece un documento: desde la portada, al pulsar una fiesta, o
     desde una guía, al pulsar una ficha de «Lo mejor de la región» (`parque-tayrona`, zona `web`).

   ![Peticiones RSC dentro de guías y documento nuevo al pasar a web](img/lab11-suave-dura.png)

4. **La precarga entre zonas.**
   - En la portada, abre **Aplicación** > **Cargas especulativas** (Application > Speculative loads) y
     deja el puntero sobre «Fiestas» un segundo: aparece la regla y la página `fiestas` en estado «Ready».
   - Al pulsar, el documento sale de la precarga (paso 1). En sus **Encabezados de solicitud** está
     `Sec-Purpose: prefetch;prerender`, la marca de las peticiones de precarga, y el `Referer` es la
     página de la otra zona.
   - Revisa el `<script type="speculationrules">` en Elements: cada zona precarga las páginas de las
     otras (`eagerness: moderate`) y excluye las suyas, las APIs, entrar, salir, la cuenta y «Mi viaje».
     ¿Por qué esas?

   ![Encabezados del documento de la ficha, pedido por la precarga desde la guía](img/lab11-encabezados.png)

5. **Una sola sesión.**
   - En Application > Cookies mira `viajacol.session_*` y `viajacol.con_sesion`: `Path=/ViajaCol`, el
     mismo para las tres zonas.
   - En fiestas, la cabecera pide `/ViajaCol/api/cuenta/yo`: en Network, esa respuesta dice
     `x-viajacol-zone: web`.
6. **Cooperación por contrato.**
   - Con sesión, en el calendario, «Agregar a Mi viaje».
   - Network muestra `GET /ViajaCol/api/mi-viaje/viajes` y luego `POST …/elementos`, ambos atendidos por
     `web`. Ninguno es una Server Action (`next-action`), porque las acciones son de otro build.
7. **La zona del equipo nuevo (spec 015).**
   - Pulsa «Guías» en el menú y abre una guía: el documento dice `x-viajacol-zone: guias` y sus scripts
     salen de `/ViajaCol/guias-static/_next/static/…`, aunque el patrón de páginas `/ViajaCol/guias*`
     también coincida con esa ruta (CloudFront evalúa antes los recursos).
   - Abre `/ViajaCol/api/health`, `/ViajaCol/api/eventos/health` y `/ViajaCol/api/guias/health`: cada una
     dice su `zone` y su commit (`version`), con `cache-control: no-store`. Pueden coincidir o no: el 8 de
     diciembre a las 19:24, mientras se publicaba la spec 012, web respondía `0658149` y eventos y guías
     `4a8ff59`; a las 20:59 las tres ya respondían `4a8ff59`.
8. **RUM por zona.**
   - Cambia de pestaña y vuelve.
   - En Network aparece un `POST` a `/ViajaCol/api/eventos/rum` (en fiestas), a `/ViajaCol/api/guias/rum`
     (en guías) o a `/ViajaCol/api/rum` (en web). En «Payload» mira el campo `zone`.

## Qué observar y cómo explicarlo

| Lo que se ve | Lo que demuestra |
|---|---|
| `x-viajacol-zone` distinto por documento | El borde reparte por ruta; cada zona es otra app (integración en servidor, U4 Tabla 2) |
| Prefijos de recursos distintos | Los builds no chocan; cada zona se publica y se restaura sola. El 403 de la fuente, que corrige el PR #60, muestra el riesgo de una URL que ignora el prefijo |
| Documento nuevo entre zonas y `rsc` dentro de la zona | Es el costo de las zonas, y las Speculation Rules lo esconden (`prefetch`, «(prefetch cache)», `Sec-Purpose`) |
| `cf-cache-status` y `x-cache` | Caché por capas: Cloudflare guarda los estáticos (`HIT`) y CloudFront el HTML (`Hit from cloudfront`, con `DYNAMIC` en Cloudflare) |
| Commits distintos en `/api/*/health` | Cada zona tiene su versión: publicar o restaurar guías no toca las demás |
| La misma cookie en las tres zonas | Una sola sesión con autenticación centralizada (recomendación de la U4) |
| `fetch` a `/api/mi-viaje/*` desde eventos | Contratos versionados en vez de código compartido de servidor |
| RUM con `zone` | Observabilidad distribuida: el tablero compara zonas |

## Notas

- Después de una precarga, Network puede mostrar de las páginas anteriores solo su documento; para ver
  todos los archivos de una página, recárgala con F5.
- La precarga depende del navegador: con el ahorro de datos o de batería activo no ocurre.
- La fila roja de `beacon.min.js` es la analítica que inserta Cloudflare; la CSP del sitio la bloquea y no
  es parte del laboratorio.
