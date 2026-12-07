# Laboratorio 11: microfrontends en la red

**Objetivo:** ver en Chrome DevTools que el sitio son tres aplicaciones (zonas: web, eventos y guías) que
se publican por separado, cómo se reparten y cómo se esconde la recarga entre ellas (specs 014 y 015).

**Dónde:** `https://aisergio.dev/ViajaCol` o el sitio compuesto en local (`npm run start:zones`,
`http://localhost:3030/ViajaCol`).

## Pasos

1. **Un documento por zona.**
   - Abre la portada con DevTools > Network («Preserve log» activado) y filtra por «Doc».
   - Pulsa «Fiestas» en el menú: aparece un documento nuevo, `fiestas`.
   - En «Headers» busca `x-viajacol-zone`: la portada dice `web` y la página de fiestas dice `eventos`.
2. **Un prefijo de recursos por zona.**
   - Filtra por «JS».
   - En la portada, los scripts salen de `/ViajaCol/_next/static/…`; en fiestas, de
     `/ViajaCol/eventos-static/_next/static/…`.
   - Mira `cache-control: immutable` y `x-cache` en los dos: ambos salen de S3 por CloudFront.
3. **Dentro de una zona no hay documento nuevo.**
   - En fiestas, abre una fiesta: Network muestra una petición con `rsc: 1` (navegación suave) y la foto
     en ventana, sin documento nuevo.
   - Desde la portada, abrir una fiesta con el buscador sí carga un documento: es otra zona.
4. **La precarga entre zonas.**
   - En la portada, abre Application > «Speculative loads» y deja el puntero sobre «Fiestas» un segundo:
     aparece la regla y la página `fiestas` en estado «Ready».
   - Al pulsar, el documento sale de la precarga: en Network la columna «Size» dice «(prefetch cache)» o
     la página aparece al instante.
   - Revisa el `<script type="speculationrules">` en Elements: ¿qué rutas excluye y por qué?
5. **Una sola sesión.**
   - En Application > Cookies mira `viajacol.session_*` y `viajacol.con_sesion`: `Path=/ViajaCol`, el
     mismo para las dos zonas.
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
   - En «Lo mejor de la región», pulsa una ficha: es de web o de eventos, así que aparece un documento
     nuevo.
   - Abre `/ViajaCol/api/guias/health` en una pestaña: el commit de guías puede ser distinto del de web.
8. **RUM por zona.**
   - Cambia de pestaña y vuelve.
   - En Network aparece un `POST` a `/ViajaCol/api/eventos/rum` (en fiestas), a `/ViajaCol/api/guias/rum`
     (en guías) o a `/ViajaCol/api/rum` (en web). En «Payload» mira el campo `zone`.

## Qué observar y cómo explicarlo

| Lo que se ve | Lo que demuestra |
|---|---|
| `x-viajacol-zone` distinto por documento | El borde reparte por ruta; cada zona es otra app (integración en servidor, U4 Tabla 2) |
| Prefijos de recursos distintos | Los builds no chocan; cada zona se publica y se restaura sola |
| Documento nuevo entre zonas y `rsc` dentro de la zona | Es el costo de las zonas, y las Speculation Rules lo esconden |
| Commits distintos en `/api/*/health` | Cada zona tiene su versión: publicar o restaurar guías no toca las demás |
| La misma cookie en las tres zonas | Una sola sesión con autenticación centralizada (recomendación de la U4) |
| `fetch` a `/api/mi-viaje/*` desde eventos | Contratos versionados en vez de código compartido de servidor |
| RUM con `zone` | Observabilidad distribuida: el tablero compara zonas |
