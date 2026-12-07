# Research: Zona de guías

Decisiones técnicas de la spec 015. Las cuatro de producto las tomó el usuario (spec, Clarifications); aquí
quedan las de implementación. Formato: decisión, por qué y alternativas.

## D-01 · La app copia el esqueleto de la zona de eventos

- **Decisión**: `apps/guias` (`@viajacol/guias`) nace del esqueleto de `apps/eventos`: mismo
  `next.config.ts` (basePath, assetPrefix propio, `output` standalone por variable, cabecera
  `x-viajacol-zone`, React Compiler, cargador de imágenes compartido), mismo layout con el shell, el mismo
  proxy de idioma y las mismas rutas de operación montadas con los manejadores del shell. Se quitan lo que
  guías no usa: DynamoDB, el slot `@modal`, ISR y el dominio de servidor.
- **Por qué**: la plataforma ya resolvió los problemas difíciles (prefijos, sesión, precarga, RUM, rutas del
  build); copiar el esqueleto es exactamente lo que haría un equipo nuevo y lo documenta la guía de
  incorporación. `build-zone.sh` y `zone-info.mjs` ya derivan todo de `@viajacol/<zona>` y `apps/<zona>`.
- **Alternativas**: un generador (`create-zone`) — más código para una sola zona nueva; queda como mejora
  en la guía de incorporación. Una app sin el shell — rompería FR-011.

## D-02 · Prefijo de recursos `/guias-static` y orden de los comportamientos

- **Decisión**: `assetPrefix: '/ViajaCol/guias-static'`. El patrón de páginas `/ViajaCol/guias*` también
  coincide con `/ViajaCol/guias-static/...`, pero en `cdn.tf` el bloque de recursos de las zonas va antes
  que el de rutas, y CloudFront usa la primera coincidencia; `zoneForPath` también mira el prefijo de
  recursos antes que las páginas. Ese orden pasa de implícito a verificado: una prueba lee `cdn.tf` y
  falla si el bloque de rutas de las zonas aparece antes que el de recursos, y otras comprueban que
  `zoneForPath` (contrato y scripts) resuelve los recursos de guías a guías. (Se descartó una regla en
  `validateZoneMap` contra prefijos que empiecen por la ruta de otra zona: con ese mismo orden, el caso
  también se reparte bien, así que la regla no protegería nada real.)
- **Por qué**: mantiene la convención `<zona>-static` y convierte el riesgo en una prueba.
- **Alternativas**: `/static-guias` — evita la coincidencia pero rompe la convención; patrones de página
  con barra (`/guias/*`) — dejaría `/guias` sin barra en la zona web.

## D-03 · Páginas estáticas y caché larga

- **Decisión**: `[locale]/guias/page.tsx` y `[locale]/guias/[region]/page.tsx` con `generateStaticParams`
  (2 idiomas × 6 regiones). Sin `dynamicParams = false`: con él, Next.js responde una región desconocida
  con el 404 global, sin shell (se vio en la E2E); sin él, la página corre, llama a `notFound()` y el 404
  sale de `[locale]/not-found`, con el aspecto del sitio (FR-007). La tabla de rutas la sigue mostrando
  como estática porque sus 12 páginas están pre-generadas. Sin `expireTime` propio: el HTML se guarda en
  CloudFront hasta la siguiente publicación de la zona, que invalida sus rutas (`invalidationPaths('guias')`).
- **Por qué**: el contenido cambia solo con una publicación; la invalidación por zona ya existe.
- **Alternativas**: ISR por hora como el calendario — no hay datos que cambien solos.

## D-04 · Contenido propio como datos tipados de la app, validado con Zod

- **Decisión**: `apps/guias/src/content/guides.ts` exporta las seis guías: por región, los textos ES/EN
  (`intro`, `whenToGo`, `gettingThere`, `tips[]`) y las referencias (`highlights` por categoría, slugs).
  `features/guides/model/schema.ts` define el esquema (los dos idiomas obligatorios, mínimos y máximos de
  FR-002 y FR-003). Una prueba valida el contenido completo y otra resuelve cada referencia contra
  `@viajacol/content` (existe y es de la región).
- **Por qué**: FR-004 pide que los textos sean del equipo de guías; un módulo tipado no necesita
  infraestructura y el build falla si el tipo no cuadra.
- **Alternativas**: agregar las guías a `@viajacol/content` — el contenido sería del equipo de contenido y
  su cambio publicaría todas las zonas (FR-017a de la 014); un CMS o una tabla — fuera de alcance y de
  costo.

## D-05 · Textos de interfaz propios con next-intl

- **Decisión**: `apps/guias/messages/{es,en}.json` con el namespace `guides` (títulos de secciones,
  etiquetas, metadatos). `i18n/request.ts` los fusiona con los mensajes compartidos; `global.d.ts` amplía el
  tipo `Messages`. Una prueba exige las mismas claves en los dos idiomas. Lo compartido (menú, pie, «Cómo
  está hecho») sigue en `@viajacol/i18n`.
- **Por qué**: autonomía del equipo (sus textos no tocan el paquete compartido ni publican otras zonas) y
  la convención de next-intl de la constitución.
- **Alternativas**: todo en `@viajacol/i18n` — cada cambio de texto de guías publicaría todas las zonas.

## D-06 · «Lo mejor de la región» con las piezas del catálogo

- **Decisión**: `GuideHighlights` (Server Component) pinta, por categoría, `CatalogCard` del paquete de
  catálogo y debajo `AddToTripButton` compacto (isla de cliente). El enlace de la tarjeta usa `IntentLink`,
  que con `ZONE=guias` y el mapa de zonas sabe que `/sitios/...`, `/platos/...`, `/experiencias/...` (web) y
  `/fiestas/...` (eventos) son de otra zona y carga el documento completo (FR-005). Las fiestas muestran sus
  meses con la etiqueta de la tarjeta (`monthsLabel`), nunca fechas de ediciones (FR-006).
- **Por qué**: mismo aspecto que el resto del sitio sin código nuevo de presentación de fichas.
- **Foto de la región (ajuste por el Lighthouse CI del PR #45)**: con la foto en el encabezado, en el
  celular el LCP era la foto de 960 px (136 KB en el Pacífico), que competía con el JavaScript por la red
  lenta: LCP 3,5 s y rendimiento 0,89. El encabezado pasó a ser solo texto y la foto va como figura después
  de «La región», con su crédito y montada al acercarse. Medido en local con el mismo perfil: LCP 1,6 s
  (ahora es el texto) y rendimiento 0,95.
- **Corrección en el shell (convergencia, T044)**: `CatalogCard` pasa `transitionTypes` a su enlace y,
  hacia otra zona, `ZoneLink` lo dibuja como `<a>`. React avisaba de una propiedad desconocida y la dejaba
  como atributo `transitiontypes`. En guías todas las tarjetas destacadas cruzan de zona, así que
  `ZoneLink` ahora quita esa propiedad junto con las demás que solo entiende el `Link` de Next.js (prueba
  en `ZoneLink.test.tsx`). Beneficia también a web y eventos sin cambiar su código.
- **Alternativas**: tarjetas propias — duplicaría estilos y accesibilidad ya probados.

## D-07 · Adaptador propio del contrato `mi-viaje` v1

- **Decisión**: `apps/guias/src/features/trips-http/` es una copia del adaptador de eventos
  (`createHttpTripActions` + `HttpTripActionsProvider`) con su prueba unitaria y una prueba de contrato en
  `tests/contracts.test.ts` (el cuerpo que envía cumple `addItemRequestSchema`).
- **Por qué**: cada zona consumidora es dueña de su adaptador y prueba el contrato por su cuenta (contratos
  guiados por el consumidor). Moverlo a un paquete obligaría a cambiar `apps/eventos` (SC-008) y crearía un
  acoplamiento de publicación.
- **Alternativas**: paquete compartido `trips-http` — es la mejora natural si llega una cuarta zona; queda
  anotada en la guía de incorporación.

## D-08 · Infraestructura: una línea y el mapa

- **Decisión**: la entrada en `zones.json` crea por `for_each` el módulo `zone["guias"]` (función arm64,
  alias `live`, Function URL con OAC, registros, alarma), sus permisos de CloudFront, su origen y su
  comportamiento de recursos; el tablero RUM y la política del runner de despliegue ya iteran
  `local.zone_names` y `module.zone`. `routed_zones` pasa a `["eventos", "guias"]` para crear las rutas en
  el mismo apply. Guías no recibe variables de entorno (`zone_environment` sin entrada).
- **Apply**: plan guardado con `-target` (el Worker de Cloudflare tiene una deriva ajena):
  `module.zone["guias"]`, `aws_lambda_permission.zone_cloudfront_url["guias"]`,
  `aws_lambda_permission.zone_cloudfront_invoke["guias"]`, `aws_cloudfront_distribution.web`, el tablero
  RUM, las consultas guardadas y la política IAM del runner; se revisa el plan antes de aplicarlo.
- **Alternativas**: activar el reparto en un segundo apply (corte por fases de la 014) — el usuario eligió
  una sola ejecución.

## D-09 · Pipeline: la zona sale del mapa, salvo dos listas

- **Decisión**: `changed-zones.mjs`, `build-zone.sh`, `publish-zone.sh`, `rollback.sh` y la matriz de
  `deploy.yml` ya derivan las zonas del mapa. Se agregan `guias` a las opciones del despliegue manual y la
  función `smoke_guias` a `smoke.sh` (versión, páginas ES/EN, 404, cabecera de zona, recursos bajo
  `/guias-static`, rutas del build, RUM y Function URL protegida). `rollback.sh` ya acepta una versión
  explícita mayor que la actual, así que «volver a N+1» es la misma operación con `version=N+1`.
- **Alternativas**: generar las opciones del `choice` desde el mapa — GitHub no lo permite.

## D-10 · Lanzamiento en una sola ejecución

- **Decisión**: (1) se fusiona el PR con el OK del usuario; la ejecución automática calcula
  `["web","eventos","guias"]`, compila los tres paquetes y espera la aprobación; (2) con el OK del usuario,
  plan y apply con `-target` (la función nace con el marcador de posición: salud 200, todo lo demás 503 sin
  caché); (3) el usuario aprueba y se publican las tres zonas, cada una con su prueba de humo.
- **Por qué**: así la ventana del 503 dura lo que tarda la aprobación más la publicación (minutos) y no lo
  que tarda el CI de `main`.
- **Riesgo**: si la publicación de guías falla, web y eventos quedan con el menú apuntando a un 503; se
  repite la publicación de guías con el despliegue manual.

## D-11 · Demo: aviso «Guía destacada»

- **Decisión**: un PR posterior agrega en el índice un aviso «Guía destacada» (texto de la app,
  ES/EN) que enlaza a una guía. Solo cambia `apps/guias`, así que la ejecución calcula `["guias"]` y publica
  v2. Se comprueba con `/api/health` y `/api/eventos/health` que web y eventos no cambian de commit; se
  restaura con `accion=restaurar, zona=guias` (sin versión → v1) y se vuelve con `version=2`. Tiempos
  desde la aprobación, como en el simulacro de la 014.
- **Alternativas**: republicar el mismo commit — no se ve nada en pantalla.

## D-12 · Evidencia y documentación

- **Decisión**: `docs/guias/agregar-una-zona.md` (pasos, lista de verificación y la evidencia de guías en
  cada paso); ADR 0015 con la sección «Tercera zona: guías» (incluida la desviación del lanzamiento); guía de
  aprendizaje y laboratorio 11 con tres zonas; textos de «Cómo está hecho» con tres zonas;
  `specs/015-guias/evidencia.md` con el lanzamiento, la demo y la restauración.
