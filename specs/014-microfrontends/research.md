# Research: Microfrontends por zonas (spec 014)

Cada decisión resuelve una incógnita del contexto técnico. Las fuentes son el plan aprobado del proyecto,
la Lectura U4 «Microfrontends» (Tabla 2 y §4.3), la documentación de Next.js sobre Multi-Zones y el código
actual de `apps/web`.

## D-01 · Integración: zonas enrutadas en el borde (servidor), no en cliente ni con iframe

- **Decision**: cada zona es una aplicación Next.js completa con su propio `assetPrefix`. CloudFront
  reparte por ruta con un comportamiento por patrón, y pasar de una zona a otra carga el documento
  completo.
- **Rationale**: según la Tabla 2 de la U4, la integración en servidor da independencia media-alta,
  buena integración de la experiencia y complejidad media. Conserva el renderizado en el servidor (SEO,
  LCP), que es el principio I de la constitución. CloudFront ya está delante del sitio, así que el
  reparte no agrega piezas nuevas ni costo.
- **Alternatives considered**:
  - *Integración en cliente (module federation o un shell que monta apps)*: da la mejor experiencia y
    la mayor independencia, pero pierde el HTML del servidor de cada dominio, obliga a un shell en el
    cliente con JavaScript compartido y es la opción de mayor complejidad. Queda para el asistente (spec
    012) como web component, donde sí aporta.
  - *Iframe*: aislamiento máximo y complejidad baja, pero rompe la accesibilidad, la navegación, el
    historial, el SEO y el diseño adaptable. Se descarta según la Tabla 2.
  - *Una app anfitriona que reescribe hacia las demás (rewrites)*: es el ejemplo de la documentación de
    Next.js, pero convierte a la zona web en un punto único de falla y de despliegue. El borde ya
    existe y no tiene lógica de negocio.

## D-02 · Límites: dos zonas ahora (web y eventos), guias en la spec 015

- **Decision**: la zona `eventos` sirve `/fiestas`, `/fiestas/{slug}`, `/calendario` (con sus versiones
  `/en/`), la API pública `/api/fiestas` y sus rutas de operación bajo `/api/eventos/*` (salud, rutas del
  build, RUM). La zona `web` es la zona por defecto y sirve todo lo demás.
- **Rationale**: eventos es una capacidad de negocio con datos propios (la tabla `events`), una API
  pública ya existente y un ciclo de cambio distinto (las fechas). Es el corte con menor acoplamiento.
  «Mi viaje» y «Cuenta» comparten sesión y datos con casi todo; separarlos ahora sería un monolito
  distribuido.
- **Alternatives considered**: las seis zonas del plan original (contenido, destinos, eventos, mi-viaje,
  cuenta, guias); el usuario decidió tres zonas el 4 dic y las demás solo se describen en el documento.

## D-03 · Mapa de zonas: un JSON versionado como fuente única

- **Decision**: `packages/contracts/zones.json` (versión 1) lista, por zona, las rutas de página, las
  rutas de API y el prefijo de recursos. De él se derivan:
  - los comportamientos de CloudFront (`jsondecode` en Terraform);
  - los enlaces entre zonas y las reglas de precarga (TypeScript);
  - la detección de cambios, la invalidación y las pruebas de humo del pipeline (Node);
  - el enrutador local (Node).
- **Rationale**: un solo lugar evita que el borde, los enlaces y el pipeline se contradigan. JSON lo
  leen Terraform, Node y TypeScript sin compilar nada. Es la «gobernanza por contrato» de la U4.
- **Alternatives considered**: un módulo TypeScript (Terraform no lo lee); listas repetidas en cada lugar
  (se desincronizan).

## D-04 · Patrones de ruta y prefijo de recursos

- **Decision**: patrones de prefijo, la misma regla en CloudFront y en `zoneForPath`:
  - por cada ruta de página `r`: `/ViajaCol{r}*` y `/ViajaCol/en{r}*`;
  - por cada ruta de API `a`: `/ViajaCol{a}*`;
  - el prefijo de eventos (`/ViajaCol/eventos-static`) tiene un comportamiento hacia el bucket de
    estáticos (`/ViajaCol/eventos-static/_next/static/*`), con caché inmutable como el de web.

  En Next.js, `assetPrefix: '/ViajaCol/eventos-static'`, porque el prefijo reemplaza al `basePath` en los
  recursos.
- **Rationale**:
  - CloudFront admite 25 comportamientos por distribución. Con prefijos, eventos agrega 7 (11 en total)
    y guías llegará a 15; con patrones exactos (`{r}` y `{r}/*` por separado) serían 17 y 24.
  - El costo aceptado es que una ruta inexistente como `/fiestasx` la responde eventos con su 404, que
    tiene el mismo aspecto del sitio.
  - Los recursos con hash no chocan entre zonas porque viven bajo prefijos distintos, y quedan en S3
    entre publicaciones: las restauraciones y las pestañas abiertas los siguen encontrando (FR-005).
- **Alternatives considered**: patrones exactos (casi agotan el límite con la tercera zona); servir los
  recursos desde la Lambda de cada zona (más invocaciones y arranques en frío por cada script); un bucket
  por zona (más recursos sin beneficio).

## D-05 · Paquetes compartidos: shell, catálogo y contratos

- **Decision**: se extrae código de `apps/web` a tres paquetes con exportaciones explícitas por módulo
  (el mapa `exports` es la API pública del paquete):
  - `@viajacol/shell` (equipo de plataforma): cabecera, pie, navegación, buscador, idioma, tema, acceso a
    la cuenta, Web Vitals, enlaces entre zonas, reglas de precarga, i18n compartido, fechas y cargador de
    imágenes. Además, una parte de servidor (`server/*`): RUM y modos de ruta del build, que cada zona
    monta en sus propias rutas.
  - `@viajacol/catalog` (equipo de contenido): páginas de lista y ficha, tarjetas, fotos, ventana,
    filtros, «Agregar a Mi viaje» con su puerto y el borrador local.
  - `@viajacol/contracts` (todos, con revisión obligatoria): mapa de zonas y esquemas Zod v1 (fiestas,
    Mi viaje, cuenta y RUM), más los helpers puros de cada contrato.
- **Rationale**: la U4 pide un design system compartido y contratos documentados. Los paquetes se
  compilan con cada zona (`transpilePackages`), así que no hay dependencias en tiempo de ejecución entre
  zonas: compartir código no acopla los despliegues. Las exportaciones por módulo permiten mezclar
  archivos `.ts` y `.tsx` y no mezclan componentes de servidor y de cliente en un barril.
- **Alternatives considered**:
  - copiar el shell en cada zona (diverge en semanas);
  - un fragmento de cabecera servido en tiempo de ejecución (más latencia y un punto de falla);
  - un solo paquete «shared» (crece sin dueño, el antipatrón que advierte la lectura).

## D-06 · Enlaces entre zonas y precarga por intención

- **Decision**:
  - `ZoneLink` (shell) compara la zona de la ruta destino con `process.env.ZONE`, que cada app fija en
    su `next.config`. Si es la misma, usa el `Link` de next-intl; si no, usa `<a href>` con `basePath` y
    el prefijo de idioma.
  - `SpeculationRules` (shell) emite `<script type="speculationrules">` con `prerender` y
    `eagerness: "moderate"`. Las reglas cubren solo las rutas de las otras zonas y excluyen `/entrar`,
    `/salir`, `/cuenta` y `/mi-viaje`.
- **Rationale**:
  - El `Link` de Next intenta prefetch y navegación suave, que no funcionan entre builds distintos
    (documentación de Multi-Zones).
  - `moderate` prepara la página tras unos 200 ms de puntero encima o al empezar el toque (aclaración
    del 4 dic). La CSP actual (`script-src 'self' 'unsafe-inline'`) ya admite las reglas en línea.
- **Alternatives considered**: `eager` (gasta peticiones que nadie usa), solo `prefetch` (no evita el
  render), prerender en todas las rutas (incluiría páginas con efectos).

## D-07 · Sesión compartida y mínimo privilegio

- **Decision**: la sesión sigue en las cookies de Better Auth con `Path=/ViajaCol`, que reciben todas las
  zonas. La zona eventos no tiene `AUTH_SECRET` ni valida sesiones en el servidor:
  - sus páginas son públicas y cacheables;
  - el acceso a la cuenta de la cabecera usa la cookie indicadora y `GET /api/cuenta/yo`, que atiende
    web;
  - «Agregar a Mi viaje» llama a la interfaz HTTP de viajes de web (D-08).
- **Rationale**: la U4 recomienda centralizar la autenticación y minimizar el estado compartido. Una zona
  sin el secreto no puede fabricar sesiones aunque se comprometa.
- **Alternatives considered**: compartir el secreto con todas las zonas (más superficie de ataque); un
  servicio de sesión aparte (más piezas para el prototipo).

## D-08 · «Agregar a Mi viaje» desde otra zona: interfaz HTTP de web y puerto inyectado

- **Decision**:
  - La zona web expone `GET /api/mi-viaje/viajes` y `POST /api/mi-viaje/viajes/{tripId}/elementos`,
    con el contrato `mi-viaje` v1. Validan con Zod y comprueban `Sec-Fetch-Site`/`Origin` del mismo
    sitio. Verifican la sesión dentro de la ruta y toman el `sub` de la sesión. Reutilizan los casos de
    uso `listTrips` y `addFromCatalog`.
  - El diálogo ya depende del puerto `AddToTripDialogActions`. Un `TripActionsProvider` lo inyecta:
    web usa sus Server Actions y eventos usa un adaptador HTTP que traduce las respuestas a los mismos
    códigos de error.
- **Rationale**: las Server Actions pertenecen al build que las define, así que otra zona no puede
  llamarlas. El puerto existente permite cambiar el adaptador sin tocar el ViewModel ni sus pruebas
  (puertos y adaptadores, constitución II).
- **Alternatives considered**: que eventos escriba en la tabla de viajes (rompe la propiedad de los
  datos); navegar a web con parámetros para agregar allí (cambia la experiencia y pierde el día
  sugerido); un evento del navegador escuchado por otra zona (no hay otra zona en la misma página).

## D-09 · Propiedad de los datos: web consume la API pública de fiestas

- **Decision**:
  - Solo el rol de la Lambda de eventos puede leer la tabla `events`.
  - En el servidor, web pide las ediciones a `FIESTAS_API_URL` (`https://aisergio.dev/ViajaCol/api/fiestas`)
    con una caché de una hora en memoria y una espera máxima de 3 s. Si falla, devuelve `null` y el
    viaje compara por mes, como hoy.
  - En el cliente, la portada personalizada y el recomendador siguen pidiendo `/ViajaCol/api/fiestas`
    al mismo origen, y el borde lo envía a eventos.
- **Rationale**: es la regla de la U4 («cada dominio es dueño de sus datos»). CloudFront guarda la API una
  hora, así que la llamada casi nunca llega a la Lambda de eventos. El modo de respaldo ya existe.
- **Alternatives considered**:
  - permiso de lectura compartido (monolito distribuido);
  - invocar la Function URL de eventos firmada con SigV4 (requiere firmar en Node y dar permisos entre
    funciones; es mejor solución a largo plazo y queda documentada como evolución).

## D-10 · Publicación: una función, un alias y un pipeline por zona

- **Decision**:
  - El módulo `nextjs-zone` se instancia por zona (`viajacol-web`, `viajacol-eventos`), cada una con su
    alias `live` sobre versiones publicadas.
  - `deploy.yml` arranca con un job `zonas` que calcula las zonas que cambiaron (`scripts/deploy/
    changed-zones.mjs`):
    - `apps/<zona>/**` publica esa zona;
    - `packages/**`, `package*.json`, `scripts/deploy/**` y el workflow publican todas.
  - Los jobs `paquete` y `publicar` usan una matriz por zona después de una sola aprobación de
    `production`.
  - `restaurar` recibe la zona.
  - Los nombres de las funciones se derivan del secreto existente (`viajacol-web` → `viajacol-<zona>`),
    sin secretos nuevos.
  - Cada zona invalida solo sus rutas, salvo web, que invalida `/ViajaCol*` porque es la zona por
    defecto. Eso vacía la caché de eventos, pero no cambia su versión.
- **Rationale**: es el despliegue independiente que pide la rúbrica (FR-018 a FR-021). La matriz
  conserva un solo workflow fácil de auditar, y una aprobación por ejecución mantiene el control del
  responsable.
- **Alternatives considered**: un workflow por zona (duplicación); entornos por zona con revisores
  propios (gobernanza más fina, pero requiere cambiar la configuración del repositorio; queda
  documentado como opción).

## D-11 · Observabilidad por zona sin OpenTelemetry

- **Decision**:
  - Cada respuesta lleva `x-viajacol-zone: <zona>` (cabeceras de `next.config`).
  - El RUM se vuelve distribuido: el manejador vive en `@viajacol/shell/server/rum` y cada zona lo monta
    en su ruta (`/api/rum` en web, `/api/eventos/rum` en eventos).
  - Cada zona escribe su línea EMF con la dimensión `Zone` igual a su zona y con las plantillas de su
    propio build, en su propio grupo de registros.
  - El beacon v1 agrega un campo opcional `zone`: si llega y no coincide con la zona que lo recibe, se
    responde 400 (cambio compatible: los beacons sin `zone` siguen valiendo).
  - El tablero muestra el p75 por zona.
- **Rationale**: es la observabilidad distribuida de la U4 (convenciones de monitoreo comunes y datos
  por dominio). Cada zona usa las plantillas de su propio build, así que las rutas de eventos no quedan
  como «other».
- **Alternatives considered**: un colector central en web (necesitaría los manifiestos de eventos);
  OpenTelemetry con X-Ray (recorte 2 del plan).

## D-12 · Desarrollo local y E2E: enrutador que reproduce el borde

- **Decision**:
  - `scripts/dev/zone-router.mjs` es un proxy HTTP en Node, sin dependencias, que reparte por ruta con el
    mismo algoritmo de D-04 (pasa el `Host`, transmite el cuerpo y soporta WebSocket para HMR).
  - `scripts/dev/zones.mjs dev|start` arranca las apps (web en 3101, eventos en 3102) y el enrutador en
    el puerto pedido.
  - Playwright usa el enrutador como `baseURL`, así que todas las pruebas E2E existentes recorren el
    sitio compuesto, como en producción.
  - Lighthouse CI corre contra el enrutador con URLs de las dos zonas.
- **Rationale**: prueba la composición real antes de publicar (FR-025) sin que ninguna app conozca a las
  otras.
- **Alternatives considered**: rewrites en web solo para desarrollo (la app web sabría de las demás y el
  middleware de idioma interfiere); docker-compose con un nginx (más herramientas en Windows y en CI).

## D-13 · «Cómo está hecho» combina los builds en el cliente

- **Decision**: la tabla de rutas pide `/api/rutas` (web) y `/api/eventos/rutas` (eventos) en paralelo,
  marca cada ruta con su zona y avisa si una zona no responde. El diagrama agrega las zonas detrás de
  CloudFront.
- **Rationale**: es un ejemplo pequeño y real de integración en cliente de datos de dos dominios, con
  degradación parcial.
- **Alternatives considered**: que web pida las rutas de eventos en el servidor (otra llamada entre zonas
  sin beneficio).
