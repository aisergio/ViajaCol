# Feature Specification: Calendario de fiestas

**Feature Branch**: `005-calendario-fiestas`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "Calendario de fiestas: las fechas de cada edición en una tabla con su API,
calendario por meses con tarjetas y filtros en la URL, cuenta regresiva en el calendario y en la ficha,
y «Agregar a Mi viaje» en cada tarjeta"

## Clarifications

### Session 2026-11-29

- Q: ¿De dónde salen las fechas exactas? → A: de una tabla de ediciones (diciembre de 2026 a diciembre
  de 2027), sembrada desde un archivo versionado con la fuente de cada fecha y servida por una API con
  caché. Las fechas que el organizador no ha publicado se marcan como estimadas.
- Q: ¿Cómo se ve el calendario? → A: doce meses en orden desde el actual, cada uno con tarjetas de sus
  fiestas; filtros de mes, región y Patrimonio de la UNESCO en la URL.
- Q: ¿Dónde va la cuenta regresiva? → A: en la próxima fiesta del calendario y en la ficha de cada
  fiesta; en días, en horas el último día, sin segundos.
- Q: ¿Cómo se agrega una fiesta a «Mi viaje»? → A: con un botón en cada tarjeta que propone el viaje
  cuyas fechas se cruzan con la edición; sin cuenta, al borrador local.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver las fiestas mes a mes (Priority: P1)

Un visitante abre «Calendario de fiestas» y ve doce meses desde el actual. Cada mes muestra tarjetas de
sus fiestas con el nombre, las fechas de la edición, el municipio y la región, y lleva a la ficha de la
fiesta. Las fechas que el organizador todavía no publica se marcan como estimadas.

**Why this priority**: planear un viaje alrededor de una fiesta es la razón de ser de la sección, y el
calendario es el ejemplo de estado remoto del patrón (rúbrica: responsabilidades y estado, 40 pts).

**Independent Test**: abrir el calendario en español y en inglés, y comprobar el orden de los meses,
las fechas de tres fiestas conocidas y la marca de estimada.

**Acceptance Scenarios**:

1. **Given** un visitante en cualquier fecha, **When** abre el calendario, **Then** ve los doce meses
   desde el actual, en orden, cada uno con sus fiestas ordenadas por fecha de inicio.
2. **Given** una fiesta cuya edición de este año ya terminó, **Then** aparece con su próxima edición, si
   está dentro de los doce meses, y nunca con la pasada.
3. **Given** una edición cuyas fechas no ha publicado el organizador, **Then** su tarjeta dice «Fechas
   estimadas».
4. **Given** una fiesta que cruza de un mes a otro, **Then** aparece en el mes en que empieza, con el
   rango completo.
5. **Given** el calendario en inglés, **Then** los textos, los meses y las fechas salen en inglés.

---

### User Story 2 - Filtrar sin perder el estado (Priority: P1)

El visitante filtra por mes, por región o por fiestas que son Patrimonio de la UNESCO. Los filtros
viven en la dirección: se pueden compartir, sobreviven a una recarga y funcionan con «atrás».

**Why this priority**: con 24 fiestas y doce meses, filtrar es la forma de encontrar una fiesta para
unas fechas o una región. Además es el ejemplo de estado global por URL del patrón.

**Independent Test**: filtrar por región y por UNESCO, copiar la dirección en otra pestaña y ver el
mismo resultado; usar «atrás» y ver el filtro anterior.

**Acceptance Scenarios**:

1. **Given** el calendario, **When** elige la región Caribe, **Then** solo ve fiestas de esa región y
   la dirección refleja el filtro.
2. **Given** una dirección con filtros, **When** la abre, **Then** ve el calendario ya filtrado.
3. **Given** filtros aplicados, **When** pulsa «atrás», **Then** vuelve al filtro anterior.
4. **Given** filtros sin resultados, **Then** ve un mensaje y un botón para quitar los filtros.
5. **Given** un valor de filtro inválido en la dirección, **Then** se ignora y el calendario se ve
   completo.

---

### User Story 3 - Cuenta regresiva (Priority: P2)

Arriba del calendario, el visitante ve cuál es la próxima fiesta y cuánto falta. En la ficha de cada
fiesta ve su próxima edición con su propia cuenta regresiva.

**Why this priority**: hace tangible la fecha y anima a planear, pero el calendario funciona sin ella.

**Independent Test**: con el reloj fijado en una fecha de prueba, comprobar los textos en días, en
horas, en curso y sin próxima edición.

**Acceptance Scenarios**:

1. **Given** que faltan más de 24 horas, **Then** dice cuántos días faltan («Faltan 12 días», «Falta 1
   día»).
2. **Given** que faltan menos de 24 horas, **Then** dice cuántas horas faltan.
3. **Given** una edición en curso, **Then** dice que está en curso y hasta cuándo.
4. **Given** una fiesta sin próxima edición dentro del rango, **Then** su ficha no muestra cuenta
   regresiva y conserva la época del año que ya tenía.
5. **Given** un lector de pantalla, **Then** la cuenta se lee una vez y no se anuncia cada vez que
   cambia; tampoco mueve el diseño.

---

### User Story 4 - Agregar una fiesta a «Mi viaje» desde el calendario (Priority: P2)

Cada tarjeta tiene «Agregar a Mi viaje». Si el usuario tiene un viaje cuyas fechas se cruzan con la
edición, el diálogo lo propone primero y sugiere el día en que empieza la fiesta dentro del viaje. Sin
cuenta, la fiesta va al borrador local, como en la spec 007.

**Why this priority**: une el calendario con «Mi viaje», pero el botón ya existe en la ficha.

**Independent Test**: con un viaje del 5 al 12 de febrero de 2027, agregar el Carnaval de Barranquilla
desde el calendario y ver propuestos ese viaje y el día de inicio del carnaval.

**Acceptance Scenarios**:

1. **Given** un viaje cuyas fechas se cruzan con la edición, **When** pulsa «Agregar a Mi viaje»,
   **Then** el diálogo propone ese viaje y el día de inicio de la fiesta (o el primer día del viaje si
   la fiesta empezó antes).
2. **Given** que ningún viaje se cruza con la edición, **Then** el diálogo funciona como en la ficha.
3. **Given** un visitante sin sesión, **Then** la fiesta va a su borrador local.

---

### User Story 5 - Fiestas con fechas exactas en el viaje (Priority: P3)

En «Mi viaje», las fiestas sugeridas para las fechas del viaje usan las fechas exactas de la edición en
lugar de los meses del catálogo (spec 007, FR-014).

**Why this priority**: mejora una sugerencia que ya existe; sin ella, el viaje sigue sugiriendo por mes.

**Independent Test**: un viaje del 1 al 5 de febrero de 2027 ya no sugiere el Carnaval de Barranquilla
(6 al 9 de febrero), y uno del 5 al 12 sí, con sus fechas.

**Acceptance Scenarios**:

1. **Given** un viaje y una edición que se cruzan, **Then** la fiesta aparece en las sugerencias con
   las fechas de la edición.
2. **Given** un viaje en el mes de una fiesta pero sin cruzarse con su edición, **Then** la fiesta no
   aparece.
3. **Given** que las ediciones no están disponibles, **Then** las sugerencias vuelven a usar los meses
   del catálogo.

---

### Edge Cases

- **La API no responde:** el calendario muestra un error con «Reintentar»; los filtros, los enlaces y el
  resto del sitio siguen funcionando. En la ficha, la cuenta regresiva simplemente no aparece.
- **Navegador sin JavaScript:** el calendario muestra un aviso con un enlace a la lista de fiestas,
  que ya ordena por meses.
- **Zona horaria:** las fechas son de Colombia (UTC−5, sin horario de verano). La cuenta regresiva usa
  la hora de Colombia, sin importar dónde esté el visitante.
- **Fechas cambiadas por el organizador:** se corrigen en la tabla y el sitio las muestra en menos de
  una hora, sin publicar una versión nueva.
- **Fiestas con dos ediciones en el rango** (las de diciembre): el calendario muestra las dos, cada
  una en su mes; la cuenta regresiva usa la próxima.
- **Filtro de mes fuera de los doce meses mostrados:** se ignora.
- **Final del rango de datos:** cuando el rango cubra menos de doce meses hacia adelante, los meses sin
  datos dicen que las fechas aún no se han cargado.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sitio MUST ofrecer una página pública «Calendario de fiestas», en español y en inglés,
  con los doce meses desde el actual, enlazada desde la lista de fiestas y desde la navegación.
- **FR-002**: Las fechas de cada edición MUST guardarse en una tabla de datos, fuera del contenido
  versionado, con el inicio, el fin, el estado (confirmada o estimada) y la fuente. Cambiarlas MUST NOT
  requerir publicar el sitio.
- **FR-003**: El sitio MUST exponer las ediciones por una ruta de API pública de solo lectura, que
  valida su respuesta y se puede guardar en la caché de la CDN.
- **FR-004**: Los filtros de mes, región y UNESCO MUST vivir en la dirección. Los valores inválidos se
  ignoran.
- **FR-005**: Cada tarjeta MUST mostrar el nombre, las fechas en el idioma de la página, el municipio,
  la región, la marca de estimada cuando aplique y un enlace a la ficha.
- **FR-006**: La cuenta regresiva MUST mostrarse para la próxima fiesta del calendario y para la próxima
  edición en la ficha: en días, en horas cuando falten menos de 24 y «en curso» durante la edición, sin
  segundos y en hora de Colombia.
- **FR-007**: Cada tarjeta MUST permitir «Agregar a Mi viaje», proponiendo el viaje cuyas fechas se
  cruzan con la edición y el día correspondiente.
- **FR-008**: Si la API falla, el calendario MUST mostrar un error con reintento sin romper el resto de
  la página.
- **FR-009**: El calendario MUST cumplir WCAG 2.2 AA: un encabezado por mes, listas de tarjetas, filtros
  con etiqueta, foco visible y uso completo con teclado.
- **FR-010**: La lista de fiestas y las fichas MUST conservar su rendimiento y seguir saliendo de la
  caché. La cuenta regresiva no participa en el LCP ni mueve el diseño.
- **FR-011**: Cada fecha MUST tener una fuente verificable. Las estimadas guardan la regla con la que
  se calcularon.
- **FR-012**: Las sugerencias de fiestas de «Mi viaje» MUST usar las fechas exactas de la edición cuando
  existan, y los meses del catálogo cuando no.

### Key Entities

- **Edición de fiesta**: una celebración concreta de una fiesta del catálogo: la fiesta, la fecha de
  inicio, la fecha de fin, el estado (confirmada o estimada), la fuente y, si es estimada, la regla.
- **Fiesta**: la entrada del catálogo (spec 004): nombre, región, municipio, meses, época del año y si
  es Patrimonio de la UNESCO.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un visitante encuentra las fiestas de un mes y una región en menos de 30 segundos y con
  tres interacciones o menos.
- **SC-002**: El calendario cumple el presupuesto de la constitución: Lighthouse móvil de 90 o más, LCP
  de 2,5 s o menos y CLS de 0,1 o menos. La lista de fiestas y las fichas conservan sus resultados.
- **SC-003**: Las 24 fiestas tienen su próxima edición con fuente; el 100 % de las estimadas lo dice en
  su tarjeta.
- **SC-004**: En visitas repetidas, las ediciones salen de la caché de la CDN sin invocar la función.
- **SC-005**: axe no encuentra violaciones en el calendario ni en la cuenta regresiva, en los dos
  idiomas.
- **SC-006**: Un cambio de fechas en la tabla se ve en el sitio en una hora o menos, sin publicar.
- **SC-007**: La tabla no agrega costos fijos: bajo demanda, con el uso de demostración cuesta
  centavos.

## Assumptions

- **Rango de datos:** las ediciones de diciembre de 2026 a diciembre de 2027, más las que estén en curso
  al publicar. Cada año se agrega el siguiente.
- **Fuentes:** el sitio oficial del organizador o de la alcaldía cuando existe, y una fuente reconocida
  cuando no. Si el organizador no ha publicado la edición, se estima con su regla habitual (por ejemplo,
  «los cuatro días antes del Miércoles de Ceniza») y se marca.
- **Contenido:** el nombre, la región, la foto y la época del año siguen en el catálogo de la spec 004;
  la tabla solo guarda las fechas.
- **Sin JavaScript** el calendario no carga datos; la lista de fiestas sigue disponible.
- **Fuera de alcance**, en sus propias specs:
  - «Fiestas en tus fechas» en la portada personalizada (010);
  - el mapa de las fiestas (008);
  - recordatorios o avisos antes de una fiesta.
