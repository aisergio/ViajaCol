# Research: Calendario de fiestas

## D-01. Tabla de ediciones: `festival` + `start`

- **Decision:** tabla DynamoDB `viajacol-events`, bajo demanda, con clave de partición `festival` (el
  slug del catálogo) y de orden `start` (fecha ISO). Cada fila guarda `end`, `status` (`confirmed` o
  `estimated`), `source`, `rule` (solo en las estimadas) y `note` en dos idiomas (opcional).
- **Rationale:** las dos consultas son «todas las ediciones» (un `Scan` de 26 filas pequeñas, servido
  casi siempre por la CDN) y «las ediciones de una fiesta» (`Query` por `festival`). Sin índices extra.
- **Alternatives considered:** un índice por año (innecesario con 26 filas); guardar las fechas en el
  catálogo (lo descarta FR-002: cambiarlas exigiría publicar).
- **Copias:** sin recuperación a un punto en el tiempo; la semilla versionada es la copia (mismo
  criterio que `trips`, con su excepción de Checkov documentada).

## D-02. Semilla con Terraform

- **Decision:** `aws_dynamodb_table_item` con `for_each` sobre `infra/live/seeds/festival-editions.json`.
  La clave de cada recurso es `festival/start`.
- **Rationale:** reproducible, con plan previo y sin pasos manuales (constitución: «Nada se crea a
  mano»). Cambiar una fecha es editar el JSON, revisar el plan y aplicar; el sitio no se publica.
- **Riesgo:** un cambio hecho a mano en la consola se revierte en el siguiente `apply`. Por eso la
  semilla es la única forma documentada de cambiar fechas (quickstart §3).

## D-03. API con caché de CDN

- **Decision:** `GET /api/fiestas`, sin parámetros, con `Cache-Control: public, max-age=300,
  s-maxage=3600, stale-while-revalidate=86400`. Si la tabla falla, 503 con `no-store`.
- **Rationale:** la política `dynamic` de CloudFront respeta `Cache-Control` y no usa cookies en la
  clave, así que todos los visitantes comparten la misma copia (SC-004). Un cambio de fechas se ve en
  una hora o menos (SC-006). El navegador guarda la respuesta cinco minutos.
- **Alternatives considered:** `force-static` como el índice de búsqueda (las fechas quedarían en el
  build: lo descarta FR-002); Cache Components con `"use cache"` (el proyecto no los activó y la CDN ya
  resuelve la caché).

## D-04. Estado remoto con TanStack Query

- **Decision:** un `QueryClient` por pestaña, creado una vez y compartido por todas las islas que lo
  necesitan, con `staleTime` de una hora y un reintento. La respuesta se valida con el mismo esquema Zod
  del servidor. El proveedor se monta solo en el calendario y en las fichas de fiestas.
- **Rationale:** la ficha abierta desde el calendario reutiliza la respuesta sin otra petición. Las
  páginas que no lo usan no cargan la biblioteca.
- **Alternatives considered:** leer la tabla en un Server Component por petición (volvería dinámica la
  página y costaría una invocación por visita).

## D-05. Filtros en la URL

- **Decision:** `mes` (1 a 12), `region` (slug de región) y `unesco` (booleano) con nuqs, con
  `history: 'push'` para que «atrás» vuelva al filtro anterior. Los valores inválidos se ignoran, como
  en la lista del catálogo (`sanitizeFilters`).
- **Rationale:** dentro de la ventana de doce meses, cada número de mes aparece una sola vez, así que
  `mes=2` no es ambiguo y el enlace sirve en cualquier momento del año.

## D-06. Ventana de doce meses en hora de Colombia

- **Decision:** «hoy» es la fecha en `America/Bogota` (`todayInColombia`, spec 007). La ventana va del
  mes actual a once meses después. Una edición se muestra si termina hoy o después.
- **Rationale:** las fechas son locales de cada fiesta y Colombia no cambia de hora. La página estática
  no conoce «hoy» al compilar: el calendario se calcula en el cliente, que además ya espera los datos.
  (Cambió con D-11: el servidor dibuja el calendario con el día de la regeneración y el cliente lo
  recalcula al montar.)
- **Meses sin datos:** sin filtros, cada mes vacío dice que no hay fiestas; los meses posteriores al
  último dato cargado dicen que sus fechas aún no se han cargado. Con filtros, solo se muestran los
  meses con resultados.

## D-07. Cuenta regresiva

- **Decision:** `countdown(ahora, edición)` devuelve `days`, `hours`, `ongoing` o `past`. El inicio es
  la medianoche de Colombia del primer día (`T00:00:00-05:00`) y el fin, la medianoche del día siguiente
  al último. Los días se redondean hacia arriba; con menos de 24 horas, se cuentan horas.
- **Accesibilidad:** texto normal, sin `aria-live`; el intervalo de un minuto no anuncia nada. La línea
  tiene altura mínima reservada, así que no mueve el diseño al llegar los datos.

## D-08. «Agregar a Mi viaje» con la fecha de la edición

- **Decision:**
  - `AddToTripButton` recibe una `window` opcional (`start`, `end`).
  - El diálogo ordena primero los viajes que se cruzan con ella y les ofrece «Agregar al día N».
  - El día es el de inicio de la fiesta dentro del viaje, o el primero del viaje si la fiesta empezó
    antes. Los días se cuentan desde 0, como en el dominio de `trip`.
  - `addCatalogItem` y `agregarAlViaje` aceptan `day` opcional; la Server Action lo valida y el dominio
    comprueba que esté dentro del viaje.
- **Rationale:** reutiliza el diálogo de la spec 007; sin ventana, el comportamiento no cambia.

## D-09. Fiestas del viaje por fechas exactas

- **Decision:** `festivalsForTrip` pasa a ser asíncrona. Lee las ediciones del repositorio, con una
  caché de una hora en memoria como el clima, y sugiere las que se cruzan con el viaje, con sus fechas.
  Si la tabla falla, vuelve a comparar por mes (FR-012).

## D-10. Fuentes y estado de cada fecha

- **Confirmada:** el organizador, la alcaldía o un medio nacional anunció las fechas de esa edición
  (Villa de Leyva y Cali en 2026; Negros y Blancos, Barranquilla y la Leyenda Vallenata en 2027).
- **Estimada:** no hay anuncio todavía. Se calcula con la regla habitual o con la edición anterior, y la
  regla queda en la fila (`rule`). Son 21 de las 26 ediciones.
- **Hallazgos de la investigación (2026-11-29):**
  - el Festival Petronio Álvarez de 2026 se suspendió por la emergencia en Cali; su edición 30 pasa a
    2027;
  - el Festival del Currulao de 2026 se celebró del 28 al 31 de octubre, no a fin de año: el catálogo
    agrega octubre a sus meses;
  - 2027 es el centenario del Carnaval de Negros y Blancos;
  - el Carnaval del Perdón no tiene fecha publicada; se usa la regla del lunes antes del Miércoles de
    Ceniza, que coincide con la fecha de 2024.
- **Sin JavaScript:** el calendario muestra un aviso con un enlace a la lista de fiestas, que ya se
  ordena por meses. Desde D-11 los meses y las tarjetas se ven sin JavaScript; el aviso dice que no
  funcionan los filtros ni la cuenta regresiva.

## D-11. El calendario se dibuja en el servidor y se regenera cada hora

Decisión tomada después de publicar (T040), porque la medición contradijo el plan.

- **Problema:** Lighthouse móvil en producción dio 64 en español y 82 en inglés (SC-002 pide 90).
  - El HTML estático solo traía el esqueleto, y `/api/fiestas` se pedía después de hidratar, a los 4,5 s
    con la limitación. Luego React dibujaba las 22 tarjetas de una vez.
  - El plan suponía que el LCP sería el encabezado estático. En español fue el texto de «Próxima
    fiesta», que llega con los datos (LCP de 5,1 a 5,5 s).
- **Decision:**
  - La página usa ISR (`revalidate = 3600`, y `expireTime` de una hora en `next.config.ts`). El
    servidor lee la tabla, arma el calendario y el HTML ya trae los meses y las tarjetas.
  - La respuesta sale con `s-maxage=3600`: CloudFront la guarda una hora, como la API. Una copia de más
    de una hora se regenera antes de responder.
  - En la Lambda el disco es de solo lectura: con `experimental.isrFlushToDisk: false`, la página
    regenerada queda en la memoria de cada instancia, sin intentar escribirla.
  - TanStack Query sigue siendo el estado remoto. La página siembra la consulta en el servidor y la
    entrega con `HydrationBoundary`. El cliente arranca con esos datos y los refresca desde
    `/api/fiestas` cuando tienen más de una hora. Si el refresco falla, sigue mostrando los que tiene.
  - Solo los controles leen la URL con nuqs, en su propio `<Suspense>`, como en las listas (spec 004,
    D-06 y D-11). Avisan los filtros antes de pintar, y el resto del calendario se hidrata tal cual.
  - Hasta montar, el calendario usa el día con el que el servidor dibujó la página, así que la
    hidratación coincide. La cuenta regresiva se escribe al montar, en su línea reservada.
  - En el build no hay tabla, así que el servidor usa la semilla de Terraform (es la fuente de las
    fechas: quickstart §3). También la usa si la tabla no responde, y entonces el calendario muestra
    las fechas con las que se publicó.
- **Hallazgo al hidratar:** en inglés, el ICU de Node escribe los rangos con espacios finos (U+2009)
  alrededor del guion y Chrome con espacios normales, y React fallaba al hidratar (error #418).
  `lib/dates` deja espacios normales en todas las fechas, lo que también corrige los rangos de «Mi viaje».
- **Resultado en local** (build de producción, misma medición): el calendario sacó 93 y 93 en español y
  88 y 95 en inglés, con LCP de 1,5 a 1,7 s. Con la misma carga de la máquina, la lista `/fiestas` sacó
  84 y 74. La medición en producción está en la evidencia.
- **Alternatives considered:**
  - Ajustes solo en el cliente (precargar la API, repartir el render): en español el LCP seguiría
    después de hidratar, cerca de 4,5 s.
  - Página dinámica por petición: Next la marca `private, no-store`, así que cada visita invocaría la
    función, con arranques en frío.
  - Cache Components con PPR: cambiaría el modo de render de todo el sitio a días de la entrega.
  - Página estática con la semilla del build: el día y la ventana quedarían fijos hasta la siguiente
    publicación.
