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
  ordena por meses.
