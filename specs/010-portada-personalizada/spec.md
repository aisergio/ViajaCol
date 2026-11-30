# Feature Specification: Portada personalizada

**Feature Branch**: `010-portada-personalizada`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Estructura estática + streaming de «Tu próximo viaje», «Fiestas en tus
fechas» y novedades"

## Clarifications

### Session 2026-11-30

- Q: ¿Cómo se agrega lo personal sin sacar la portada de la caché de CloudFront? → A: con islas de
  cliente. El HTML sigue estático (`s-maxage=31536000`). Después de hidratar, y solo si hay cookie
  indicadora de sesión o borrador local, se carga diferido el bloque personal, que pide
  `/api/mi-viaje/proximo` (privado, sin caché) y `/api/fiestas` (ya en caché). Un visitante anónimo no
  hace peticiones nuevas. Se descartan PPR con Cache Components y la página dinámica (research D-01).
- Q: ¿Qué muestra «Tu próximo viaje»? → A: el resumen del viaje que empieza antes y aún no termina:
  nombre, fechas, «faltan N días» o «en curso», días, viajeros, elementos por categoría, «Abrir viaje» y
  cuántos viajes más hay. Sin sesión y con borrador: cuántos elementos guardó y «Entra para ponerle
  fechas». Sin nada: la invitación al recomendador.
- Q: ¿Cómo se comporta «Fiestas en tus fechas»? → A: solo con un viaje con fechas: las ediciones
  exactas de la spec 005 que se cruzan con esas fechas, con su cuenta regresiva y «Agregar a Mi viaje»
  (el diálogo propone el día). Sin viaje con fechas, una invitación estática al calendario.
- Q: ¿Qué pasa con las novedades? → A: la lista de noticias sigue estática; en el navegador se marcan
  con «Nuevo» las publicadas después de la última visita y un aviso dice cuántas son.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver mi próximo viaje al abrir el sitio (Priority: P1)

Ana tiene cuenta y un viaje a Cartagena en diciembre. Al abrir la portada ve, debajo de la foto
principal, cuánto falta para su viaje, qué lleva guardado y un enlace para abrirlo.

**Why this priority**: es lo que hace personal a la portada; sin esto la spec no existe.

**Independent Test**: con sesión y dos viajes futuros, abrir la portada y ver el más próximo con su
cuenta regresiva, sus elementos por categoría y «1 viaje más».

**Acceptance Scenarios**:

1. **Given** sesión iniciada y un viaje que empieza en 20 días, **When** Ana abre la portada, **Then**
   ve el nombre, las fechas, «Faltan 20 días», los días, los viajeros, los elementos por categoría y
   «Abrir viaje».
2. **Given** un viaje en curso, **When** abre la portada, **Then** dice «En curso hasta el …».
3. **Given** tres viajes futuros, **When** abre la portada, **Then** ve el más próximo y «2 viajes más»,
   que lleva a «Mi viaje».
4. **Given** sesión sin viajes futuros, **When** abre la portada, **Then** ve «No tienes viajes
   próximos» con enlaces para crear uno y para pedir ideas.
5. **Given** que la API falla, **When** abre la portada, **Then** ve un aviso y el enlace a «Mi viaje»;
   el resto de la portada no cambia.

---

### User Story 2 - Fiestas que caen en mis fechas (Priority: P1)

Ana ve qué fiestas del calendario ocurren durante su próximo viaje y las agrega a su plan.

**Why this priority**: une el calendario (spec 005) con «Mi viaje» (spec 007), que es la razón de
personalizar.

**Independent Test**: con un viaje del 5 al 12 de febrero y el Carnaval de Barranquilla del 6 al 9,
ver el carnaval con sus fechas, su cuenta regresiva y «Agregar a Mi viaje».

**Acceptance Scenarios**:

1. **Given** un viaje con fechas y ediciones que se cruzan con ellas, **When** abre la portada, **Then**
   ve cada fiesta una vez, en orden de inicio, con sus fechas, «fecha estimada» si lo es, la cuenta
   regresiva y «Agregar a Mi viaje».
2. **Given** una fiesta de la lista, **When** pulsa «Agregar a Mi viaje», **Then** el diálogo propone el
   viaje y el día de la edición (spec 005).
3. **Given** que ninguna edición cae en las fechas, **When** abre la portada, **Then** lo dice y enlaza
   el calendario en el mes del viaje.
4. **Given** un viaje posterior a las fechas cargadas, **When** abre la portada, **Then** dice que aún no
   hay fechas de fiestas para ese periodo.
5. **Given** que no hay sesión o no hay viaje con fechas, **When** abre la portada, **Then** ve la
   invitación al calendario, sin peticiones.

---

### User Story 3 - Mi borrador sin cuenta (Priority: P2)

Luis no tiene cuenta, pero guardó lugares en el borrador de «Mi viaje». La portada se lo recuerda y lo
invita a entrar para ponerle fechas.

**Why this priority**: el plan pide personalizar también sin cuenta (borrador local de la spec 007).

**Independent Test**: con tres elementos en el borrador y sin sesión, ver «3 elementos guardados en
este navegador» con sus categorías, «Entra para ponerle fechas» y «Ver Mi viaje».

**Acceptance Scenarios**:

1. **Given** un borrador con elementos y sin sesión, **When** abre la portada, **Then** ve cuántos
   elementos tiene por categoría, «Entra para ponerle fechas» (con regreso a «Mi viaje») y «Ver Mi
   viaje», sin pedir nada al servidor.
2. **Given** ni sesión ni borrador, **When** abre la portada, **Then** ve la invitación al recomendador
   y a «Mi viaje», que ya viene en el HTML.

---

### User Story 4 - Novedades desde mi última visita (Priority: P3)

Ana vuelve después de unos días y ve marcadas con «Nuevo» las noticias publicadas desde su última
visita.

**Why this priority**: es un detalle de personalización sin servidor; la portada funciona sin él.

**Independent Test**: con una última visita guardada el 21 de noviembre, abrir la portada y ver «Nuevo»
en las noticias posteriores y el aviso con cuántas son; al recargar, las marcas ya no están.

**Acceptance Scenarios**:

1. **Given** una última visita registrada, **When** abre la portada, **Then** las noticias publicadas
   después llevan «Nuevo» y un aviso dice «N novedades desde tu última visita».
2. **Given** la primera visita, **When** abre la portada, **Then** no hay marcas y queda registrada.
3. **Given** que ya vio las marcas, **When** recarga, **Then** no se repiten.

### Edge Cases

- La cookie indicadora existe pero la sesión venció: la API responde 401, borra el indicador y la
  portada muestra el borrador o la invitación.
- Con sesión y con borrador a la vez: manda la sesión (el borrador se migra en «Mi viaje», spec 007).
- Un viaje sin elementos: dice que aún no tiene elementos.
- Más de cuatro fiestas en las fechas: se ven cuatro y un enlace al calendario.
- `localStorage` bloqueado (navegación privada estricta): la portada funciona sin borrador ni marcas.
- JavaScript desactivado: se ve la versión estática con las invitaciones.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El HTML de la portada (ES y EN) es el mismo para todos, sin datos personales, y se sigue
  sirviendo como estático y cacheable (`s-maxage=31536000`).
- **FR-002**: Debajo de la foto principal hay una franja «Para ti» con dos tarjetas, «Tu próximo viaje»
  y «Fiestas en tus fechas». El HTML trae la versión sin sesión ni borrador (invitaciones).
- **FR-003**: Sin cookie indicadora de sesión ni borrador con elementos, el navegador no pide nada nuevo
  ni descarga el código del bloque personal.
- **FR-004**: Con cookie indicadora, el bloque personal pide `GET /api/mi-viaje/proximo`; mientras
  llega, muestra un esqueleto del mismo tamaño aproximado.
- **FR-005**: `GET /api/mi-viaje/proximo` verifica la sesión dentro de sí mismo y responde el resumen
  del próximo viaje del usuario (el que empieza antes entre los que no han terminado, en hora de
  Colombia) y cuántos viajes futuros más tiene, siempre con `Cache-Control: private, no-store`. Sin
  sesión responde 401 y borra la cookie indicadora.
- **FR-006**: «Tu próximo viaje» muestra nombre, fechas, cuenta regresiva («Faltan N días», «Faltan N
  horas» o «En curso hasta el …»), días, viajeros, elementos por categoría y los enlaces «Abrir viaje» y
  «N viajes más».
- **FR-007**: «Fiestas en tus fechas» usa las ediciones de `GET /api/fiestas` (`editionsQuery`, la misma
  clave del calendario) y la regla de cruce de la spec 005: una fiesta por festival, en orden de inicio,
  hasta cuatro, con «fecha estimada» cuando aplica, cuenta regresiva y «Agregar a Mi viaje» con las
  fechas de la edición.
- **FR-008**: Sin sesión y con borrador, «Tu próximo viaje» muestra los elementos del borrador por
  categoría, «Entra para ponerle fechas» y «Ver Mi viaje», sin peticiones al servidor.
- **FR-009**: Las noticias publicadas después de la última visita llevan «Nuevo» y un aviso dice
  cuántas son; la marca de la última visita vive en `localStorage` (`viajacol:novedades-vistas`) y la
  primera visita no marca nada.
- **FR-010**: Lo que aparece después de hidratar no mueve el contenido visible (CLS ≤ 0,1): las
  marcas «Nuevo» se superponen a la foto y la franja reserva su alto.
- **FR-011**: Las tarjetas se anuncian como ocupadas mientras cargan, todo se usa con teclado y los
  textos existen en español e inglés.
- **FR-012**: La prueba de humo comprueba que la portada sigue cacheable y que la API nueva responde
  401 privada sin sesión.

### Key Entities

- **Resumen del próximo viaje**: identificador, nombre, fechas, viajeros, total de elementos y elementos
  por categoría; más el número de viajes futuros restantes.
- **Fiesta en tus fechas**: festival, nombre, lugar, fechas de la edición, si es estimada y el día del
  viaje en que cae.
- **Última visita a las novedades**: la fecha de la noticia más reciente que la persona ya vio.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: La portada sigue en la caché: el HTML responde `s-maxage=31536000` sin `private` ni
  `no-store`, y en producción la segunda petición sale de CloudFront.
- **SC-002**: La portada cumple el presupuesto de la constitución en español y en inglés: Lighthouse
  móvil de 90 o más, LCP de 2,5 s o menos y CLS de 0,1 o menos.
- **SC-003**: Un visitante anónimo sin borrador no hace ninguna petición a `/api/mi-viaje/proximo` ni a
  `/api/fiestas` (E2E).
- **SC-004**: axe no encuentra violaciones en la portada anónima, con borrador y con sesión.
- **SC-005**: Con sesión, el resumen del viaje y sus fiestas aparecen sin recargar la página (E2E con
  la API simulada).

## Assumptions

- La cookie indicadora de sesión (`viajacol.con_sesion`, spec 006) y el borrador local
  (`viajacol:mi-viaje-borrador`, spec 007) ya existen y se reutilizan.
- Las noticias son las 6 de demostración de la spec 004; sus fechas son de publicación.
- Los nombres de las fiestas salen del catálogo, que la página estática le pasa al bloque personal.
- Dependencias: specs 004 (catálogo y noticias), 005 (ediciones y `editionsQuery`), 006 (sesión) y 007
  («Mi viaje», borrador y «Agregar a Mi viaje»).
