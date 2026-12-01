# Research: Cómo está hecho

## D-01. Las métricas llegan a CloudWatch por EMF, no por `PutMetricData`

- **Decision:** `/api/rum` escribe una línea JSON con formato EMF (*Embedded Metric Format*) en la salida
  estándar. La función ya envía su salida a su grupo de registros, y CloudWatch Logs extrae las métricas de
  cada línea EMF.
- **Rationale:**
  - No hace falta dependencia nueva (`@aws-sdk/client-cloudwatch`) ni permiso nuevo: la función ya puede
    escribir en su grupo de registros.
  - Costo por evento: una línea de unos 350 bytes cuesta US$0,50 por GB, unos US$0,18 por millón de
    navegaciones. `PutMetricData` cuesta US$0,01 por cada 1.000 llamadas pasado el millón gratis: unos
    US$10 por millón, unas 50 veces más.
  - La línea queda en el registro con la ruta, el idioma y el tipo de navegación: Logs Insights calcula el
    p75 por ruta sin crear métricas nuevas (D-02).
- **Verificación:** la función corre Next.js detrás del Lambda Web Adapter, sin el cliente de tiempo de
  ejecución de Node que antepone fecha y nivel a cada línea, así que la línea llega como JSON puro.
- **Alternatives considered:** `PutMetricData` con el SDK y un permiso limitado al namespace con la
  condición `cloudwatch:namespace`. Es más directo, pero agrega una dependencia, una llamada por envío y el
  costo por llamada.

## D-02. Una sola dimensión: `Zone=web`

- **Decision:** las cinco métricas (`LCP`, `INP`, `CLS`, `FCP`, `TTFB`) llevan solo la dimensión
  `Zone=web`. La plantilla de la ruta, el idioma, el tipo de navegación y la calificación van como
  propiedades de la línea.
- **Rationale:** CloudWatch cobra US$0,30 al mes por cada combinación de métrica y dimensiones. Con
  `Zone` son 5 métricas, dentro de las 10 gratuitas. Con la ruta como dimensión serían unas 30 rutas × 5 =
  150 métricas, unos US$45 al mes. `Zone` prepara la E3, donde cada microfrontend tendrá la suya.

## D-03. Los modos de renderizado salen de los manifiestos del build, en tiempo de ejecución

- **Decision:** `GET /api/rutas` lee los manifiestos que el build deja en `.next/`:
  - `app-path-routes-manifest.json`: todas las rutas del App Router y si son página o manejador;
  - `prerender-manifest.json`: las páginas generadas en el build, con sus segundos de revalidación;
  - `diagnostics/route-bundle-stats.json`: el JavaScript de la primera carga de cada página.

  Una función pura los clasifica: estática si se generó sin revalidación, ISR si tiene segundos y
  dinámica si no se generó.
- **Rationale:**
  - Los dos primeros manifiestos viajan en la salida *standalone* (los lista `required-server-files.json`),
    así que la función lee el build que está atendiendo. El tercero lo copia `build-web.sh`.
  - La página no puede leerlos al generarse: Next.js escribe los manifiestos al final del build, después
    de prerenderizar las páginas.
  - La respuesta queda en CloudFront hasta la siguiente publicación, que invalida `/ViajaCol*`.
- **Alternatives considered:**
  - una lista escrita a mano (se desactualiza con cada spec);
  - un script después del build que escriba un JSON en `public/` (cambia el build de CI y de despliegue);
  - compilar dos veces.

## D-04. Un envío por ocultamiento, cada métrica una vez

- **Decision:** el reporter junta las métricas en una cola y la envía cuando `visibilitychange` pasa a
  `hidden` o con `pagehide`, con `navigator.sendBeacon` y texto plano (tipo de contenido seguro para CORS);
  si el navegador no tiene `sendBeacon` o lo rechaza, usa `fetch` con `keepalive`. Cada métrica se envía una
  sola vez por su `id`.
- **Rationale:** es lo que recomienda web-vitals: LCP se fija con la primera interacción, y CLS e INP
  pueden cambiar hasta que la página se oculta. Un envío por ocultamiento ahorra peticiones contra el
  límite del borde (150 cada 10 s por IP).

## D-05. Protección de `/api/rum`

- **Decision:**
  - solo mismo origen: si llega `Sec-Fetch-Site` y no es `same-origin`, 403;
  - cuerpo de 4 KB o menos (413), JSON validado con Zod: versión, hasta 10 navegaciones, nombres de
    métrica conocidos y valores en rangos posibles (400);
  - la página se convierte en la plantilla de ruta del build (`/en/sitios/valle-de-cocora` →
    `/[locale]/sitios/[slug]`), así que nunca se registra un identificador;
  - cada instancia acepta 30 navegaciones por minuto (cubeta de fichas) y responde 429 al resto;
  - delante sigue la regla del borde de Cloudflare.
- **Rationale:** el envío es público por naturaleza. Lo que se puede acotar es qué se registra y cuánto: el
  peor caso sostenido es de 10 instancias (límite de la cuenta) × 30 por minuto, unos 13 millones de líneas
  al mes, unos 4,5 GB, cerca de US$2,3. Las alertas del presupuesto avisan antes.

## D-06. Muestreo al 100 %

- **Decision:** la tasa vive en una constante (`RUM_SAMPLE_RATE = 1`) y se decide una vez por carga.
- **Rationale:** con pocos visitantes, muestrear perdería la señal, y el costo es por GB, no por evento.
  Si el tráfico crece, se baja la constante.
- **Navegadores automatizados:** con `navigator.webdriver` (Playwright, Lighthouse y los bots que se
  declaran) no se envía nada. Así las pruebas E2E y los Lighthouse contra producción no dejan métricas
  falsas, y la suite E2E no agota el límite por instancia del servidor de pruebas.

## D-07. El diagrama no necesita JavaScript

- **Decision:** el diagrama y los laboratorios son componentes del servidor con `<details>`. Solo el panel
  de métricas y la tabla de rutas son islas de cliente.
- **Rationale:** principio I de la constitución (*server-first*) y menos trabajo en el hilo principal para
  SC-001.
- **Tabla diferida:** la tabla se pide y se dibuja cuando está a 600 px de la pantalla, y su código
  (TanStack Query, Zod y la vista) llega en un chunk aparte con `React.lazy`. Dibujarla al cargar dejaba el
  tiempo de bloqueo en 600–1400 ms y el rendimiento en 74–83; diferida, el JavaScript de la primera carga
  baja de 733 a 590 KB y Lighthouse queda en 95–97 (evidencia).

## D-08. El panel usa la misma librería que el RUM

- **Decision:** el panel lee el store que llena `useReportWebVitals`; no se agrega `web-vitals` para tener
  `reportAllChanges`.
- **Rationale:** el panel muestra exactamente lo que se envía a CloudWatch, y explica por qué LCP espera la
  primera interacción y CLS e INP el ocultamiento de la pestaña: es parte del laboratorio de Web Vitals.

## D-09. Tablero en Terraform

- **Decision:** `aws_cloudwatch_dashboard` con el p75 de las cinco métricas, el número de muestras y un
  widget de Logs Insights con el p75 por ruta.
- **Rationale:** los tres primeros tableros son gratis y el tablero sirve para el video y la evidencia.

## D-10. Mensajes del cliente por página y tope del paquete

- **Decision:** el layout del idioma manda al cliente solo los mensajes que usan todas las páginas
  (`layoutClientMessages`); las páginas con mensajes propios (`howBuilt`, recomendador, portada, cuenta y
  Mi viaje) llevan un proveedor que hereda el catálogo completo. `build-web.sh` copia el contenido de
  `public` sin anidarlo y falla si el paquete pasa de 250 MiB descomprimido (PR #33). Ver ADR 0014.
- **Rationale:** el despliegue #49 falló porque Lambda rechazó más de 250 MiB. El catálogo completo
  (31 KB) iba en el HTML y en tres archivos `.rsc` de cada una de las 527 rutas pre-renderizadas, y
  `howBuilt` (9,8 KB) lo pasó del borde; además, 28 MiB de fotos viajaban en `public/public`. Solo con
  el arreglo de `public` el paquete cabe en 231 MiB, por encima del aviso del 90 %; con los mensajes por
  página baja a 203 MiB.
- **Alternatives considered:** imagen de contenedor (cambio de plataforma); ISR a pedido para las fichas
  (primer visitante lento y otros modos en la spec 004); quitar solo `howBuilt` (sin margen para la 008).
