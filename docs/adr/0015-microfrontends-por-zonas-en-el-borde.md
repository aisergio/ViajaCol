# ADR 0015: Microfrontends por zonas enrutadas en el borde

- **Estado**: aceptado (2026-12-04), spec 014.
- **Contexto**:
  - La Entrega 3 pide evolucionar el front-end hacia microfrontends: justificar el cambio por el
    crecimiento, delimitar dominios, elegir la integración (cliente, servidor o iframe) con su gobernanza
    y demostrar un prototipo.
  - Escenario de crecimiento: un equipo nuevo se encarga de los eventos (fiestas y calendario). Sus fechas
    cambian sin que cambie el resto del sitio, y otro equipo llegará con Guías (spec 015). Con una sola
    app, cada cambio de cualquier equipo se compila, se aprueba y se publica junto con todo lo demás.
  - La Lectura U4 compara las integraciones (Tabla 2) con cinco criterios (§4.3): SEO, madurez del
    equipo, aislamiento, complejidad y rendimiento percibido. Advierte que los microfrontends no reducen
    la complejidad: la redistribuyen.

## Decisión

- **Zonas de Next.js (Multi-Zones), una app por dominio:**
  - `web` es la zona por defecto (portada, contenido, Mi viaje, cuenta, «Cómo está hecho»);
  - `eventos` sirve fiestas, calendario y `/api/fiestas`;
  - cada zona tiene su `assetPrefix` (`/ViajaCol/eventos-static`) y las direcciones públicas no cambian.
- **Integración en el servidor, en el borde:**
  - CloudFront reparte por ruta con patrones de prefijo (`/ViajaCol/fiestas*`, `/ViajaCol/en/fiestas*`,
    `/ViajaCol/api/fiestas*`);
  - ninguna app reenvía a otra;
  - pasar de una zona a otra carga el documento, y las Speculation Rules (intención moderada) lo preparan
    antes del clic.
- **Mapa de zonas como fuente única** (`packages/contracts/zones.json`): lo leen Terraform (orígenes y
  comportamientos), los enlaces (`ZoneLink`), las reglas de precarga, el pipeline (qué publicar e
  invalidar) y el enrutador local. Una prueba verifica que la versión en JavaScript de los scripts y la
  de TypeScript repartan igual.
- **Gobernanza por paquetes y contratos:**
  - `@viajacol/shell` (plataforma) y `@viajacol/catalog` (contenido) se comparten en el build;
  - `@viajacol/contracts` define los contratos v1 en Zod (fiestas, mi-viaje, cuenta, rum);
  - cada zona prueba lo que produce y lo que consume;
  - un cambio compatible entra en v1 y uno incompatible sale como v2 al lado.
- **Una sola sesión, sin compartir secretos:**
  - las cookies de Better Auth (`Path=/ViajaCol`) llegan a todas las zonas;
  - eventos no tiene `AUTH_SECRET`;
  - la cabecera usa `/api/cuenta/yo`, y «Agregar a Mi viaje» usa la interfaz HTTP de web por el puerto
    `AddToTripDialogActions`.
- **Cada zona es dueña de sus datos:** solo el rol de eventos lee la tabla `events`. Web consume el
  contrato público con caché de una hora y respaldo por mes.
- **Despliegue independiente:**
  - una función con alias `live` por zona;
  - `deploy.yml` calcula las zonas que cambiaron y publica una matriz tras una sola aprobación;
  - restaurar una zona es mover su alias.
- **Observabilidad por zona:** la cabecera `x-viajacol-zone`, registros y alarmas por función, y RUM
  distribuido con la dimensión `Zone`.

## Alternativas descartadas

- **Integración en el cliente (module federation o un shell que monta apps):** según la Tabla 2 da la
  mejor experiencia y la mayor independencia, pero también la mayor complejidad. Además pierde el HTML del
  servidor de cada dominio, que es el principio I de la constitución y la base del LCP y el SEO. Se usará
  donde sí aporta: el asistente como web component (spec 012).
- **Iframe:** aislamiento máximo y complejidad baja, pero rompe la accesibilidad (foco, lectores de
  pantalla), el historial, el SEO y el diseño adaptable.
- **Una app anfitriona con `rewrites` hacia las demás** (el ejemplo de Next.js): la zona web sería un punto
  único de falla y de despliegue para todas. El borde ya existe y no tiene lógica de negocio.
- **Variantes de un mismo build:** no hay despliegue independiente real; el código sigue acoplado.

## Consecuencias

- **A favor:**
  - un cambio en eventos se publica y se restaura sin tocar web;
  - las fallas quedan aisladas por zona;
  - los equipos tienen dueños claros de código, datos y contratos;
  - guías se agregó con una entrada en el mapa y una app (spec 015; ver «Tercera zona: guías»).
- **En contra, y cómo se mitiga:**
  - Recarga entre zonas: las Speculation Rules la esconden en Chromium; los demás navegadores navegan
    normal.
  - JavaScript del shell repetido en cada zona: cada build trae su copia, cacheada por zona.
  - Diferencias de versión del shell entre zonas: los cambios del shell publican todas las zonas.
  - Más piezas que operar (dos funciones y un pipeline con matriz): se automatizan con el mapa.
- **Costos:**
  - la segunda función entra en el nivel gratuito de Lambda;
  - el RUM pasa de 5 a 10 métricas, justo las 10 gratuitas de CloudWatch. Con guías serán 15 (unos US$1,50
    al mes), dentro de los US$10.
- **Corte sin interrupción (patrón strangler fig):**
  1. se crea la zona con `routed_zones = []`;
  2. se publica eventos;
  3. se activa su reparto;
  4. se publica web sin las rutas que cedió.

  La prueba de humo de una zona sin tráfico comprueba la versión en la función.
- La zona web necesita `FIESTAS_API_URL`. Si la API no responde a tiempo, el viaje compara por mes.

## Tercera zona: guías (spec 015, 2026-12-07)

- **Cómo entró:** una entrada en `packages/contracts/zones.json` y la app `apps/guias`, copiada del
  esqueleto de eventos. El borde, los enlaces, la precarga, el pipeline, el enrutador local, el RUM y la
  tabla de rutas la siguieron sin cambiar el código de producción de web ni de eventos. El proceso quedó en
  la [guía de incorporación](../guias/agregar-una-zona.md).
- **CloudFront:** 4 comportamientos nuevos (15 de 25). El prefijo `/guias-static` empieza como la ruta
  `/guias`; funciona porque los comportamientos de recursos van antes que los de rutas, y una prueba
  verifica ese orden en `cdn.tf`.
- **Desviación aceptada: lanzamiento en una sola ejecución.** A diferencia del corte por fases de eventos,
  el usuario eligió crear la función y su reparto en el mismo apply y publicar las tres zonas con una sola
  aprobación (el shell activa «Guías» en el menú de todas). Mientras termina esa ejecución, `/guias`
  responde el 503 «se está publicando» del marcador de posición del módulo. Para acortar esa ventana, el
  apply se hace mientras la ejecución espera la aprobación. Queda en los «ajustes realizados» de la E3.
- **Datos y permisos:** la zona no tiene variables de entorno, tablas ni el secreto de la sesión; sus
  páginas son estáticas. «Agregar a Mi viaje» usa la interfaz HTTP de web con un adaptador propio.
- **Costo con tres zonas (estimado):** el RUM pasa de 10 a 15 métricas (5 × US$0,30 = US$1,50 al mes) y el
  módulo suma 3 alarmas (US$0,30 al mes si ya se pasaron las 10 gratuitas). La tercera función, CloudFront
  y S3 siguen en el nivel gratuito con el tráfico del prototipo. Unos US$1,80 al mes más, dentro del tope
  de US$10.

## CSS en línea en las zonas con prefijo (2026-12-08)

- **Problema:** eventos y guías pedían las fuentes de `next/font` a la carpeta de web
  (`/ViajaCol/_next/static/media/…`) y no a la suya. Solo funcionaba si web había publicado el mismo
  archivo. El 8 de diciembre, mientras eventos y guías ya estaban en `4a8ff59` y web seguía en `0658149`,
  Google había cambiado el archivo de Inter entre los dos builds y CloudFront respondió 403 a la fuente
  principal (latín) en /fiestas y /guias (lo encontró el laboratorio de DevTools). La precarga sí usaba el
  prefijo de la zona, así que además cada fuente se bajaba dos veces.
- **Causa (Next.js 16.4.6 con Turbopack; igual en canary):** con `experimental.inlineCss`,
  `crates/next-api/src/project.rs` activa `should_use_absolute_url_references`, y
  `turbopack-css/src/references/url.rs` escribe cada url() como `/` más la ruta del archivo en la salida.
  Esa ruta lleva el basePath pero no el assetPrefix, porque no pasa por `asset_url()`, que sí lo aplica. Sin
  CSS en línea, las url() son relativas a la hoja y resuelven bajo el prefijo.
- **Decisión:** las zonas con prefijo compilan en dos fases con `scripts/build/next-build-zone.mjs`:
  1. `next build --experimental-build-mode=compile`;
  2. corrección de las url() en las hojas y en los manifiestos que llevan el CSS en línea;
  3. `next build --experimental-build-mode=generate`, que prerenderiza y arma la salida standalone;
  4. el script falla si queda alguna url() sin prefijo en `.next`.

  La corrección va antes del prerender porque el CSS en línea también viaja en el payload RSC (en el HTML y
  en los `.rsc`) como fila `T`, con su longitud en bytes: así React la calcula sobre el CSS corregido.
  `outputHashSalt` renombra una vez los archivos con hash para que CloudFront no sirva la hoja vieja con el
  mismo nombre.
- **Pruebas:** la E2E «las fuentes de … salen del prefijo de … y cargan» (reglas `@font-face` y cada
  petición de fuente en /fiestas, /guias y /sitios), las pruebas de `scripts/build` y `check_zone_fonts` en
  la prueba de humo de eventos y guías.
- **Descartado:**
  - apagar `inlineCss` en las zonas: es lo más simple, pero en Lighthouse local (limitación aplicada,
    mediana de 3 corridas) el FCP y el LCP de /fiestas, /calendario y /guias subieron entre 0,7 y 1,0 s, y
    el LCP de /calendario pasó de 1,53 a 2,53 s, por encima del presupuesto de 2,5 s (D-11 de la spec 004);
  - reescribir el HTML y los `.rsc` ya generados: obliga a recalcular las filas `T` del protocolo de Flight;
  - compilar las zonas con webpack, o subir sus fuentes a la carpeta de web, que rompe la independencia
    entre zonas.
- **Salida:** cuando Turbopack aplique el assetPrefix en esas url(), el script avisará que no encontró nada
  que corregir, y las zonas podrán volver a `next build`.
