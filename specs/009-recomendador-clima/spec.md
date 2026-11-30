# Feature Specification: Recomendador con clima

**Feature Branch**: `009-recomendador-clima`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Asistente de 4 pasos (`useReducer`) cuyos resultados pasan al plan; clima
por Route Handler con caché"

## Clarifications

### Session 2026-11-30

- Q: ¿Qué pregunta el asistente en sus 4 pasos? → A: cuándo viaja, qué clima busca (cálido, templado,
  frío o le da igual, con el clima real de esas fechas), qué le gusta (naturaleza, cultura e historia,
  fiestas, comida, experiencias) y cuántos días tiene; los días fijan cuántas regiones y lugares sugiere.
- Q: ¿Qué pasa con las sugerencias? → A: cada una tiene el botón «Agregar a Mi viaje» de siempre (sin
  cuenta va al borrador; con cuenta abre los viajes). Con sesión, otro botón crea un viaje con esas fechas.
- Q: ¿De dónde sale el clima? → A: de Open-Meteo en vivo, por una ruta del sitio con caché: el pronóstico
  si el viaje empieza en 16 días o menos y, si no, el clima típico del mes.
- Q: ¿Dónde vive? → A: en su propia página, `/recomendador`, con un enlace en el menú principal y otro en
  «Mi viaje» cuando está vacío.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Recibir sugerencias en cuatro pasos (Priority: P1)

Ana sabe cuándo puede viajar, pero no a dónde. Responde cuatro preguntas y recibe las regiones y los
lugares que mejor le van, con el clima que tendrán en esas fechas.

**Why this priority**: es la funcionalidad; sin ella no hay recomendador.

**Independent Test**: elegir una fecha, «cálido», «naturaleza» y «una semana» y comprobar que salen dos
regiones con lugares cálidos de naturaleza y su clima.

**Acceptance Scenarios**:

1. **Given** el paso 1, **When** Ana elige una fecha entre hoy y un año, **Then** puede seguir; una fecha
   fuera de ese rango muestra el error junto al campo.
2. **Given** el paso 2, **When** se ve, **Then** cada opción de clima dice cuántos lugares lo tienen en
   esas fechas.
3. **Given** los cuatro pasos respondidos, **When** Ana pide las sugerencias, **Then** ve 1, 2 o 3
   regiones (según los días), cada una con su clima y sus lugares, fiestas y platos.
4. **Given** cualquier paso, **When** vuelve atrás, **Then** conserva lo que había elegido.

---

### User Story 2 - Llevar las sugerencias a «Mi viaje» (Priority: P1)

Las sugerencias pasan al plan: cada una se agrega a «Mi viaje», y con sesión Ana puede crear un viaje con
esas fechas.

**Why this priority**: el plan de la E2 pide que los resultados pasen al plan.

**Independent Test**: agregar un sitio sugerido al borrador sin cuenta y verlo en «Mi viaje».

**Acceptance Scenarios**:

1. **Given** una sugerencia, **When** Ana pulsa «Agregar a Mi viaje» sin cuenta, **Then** queda en el
   borrador, como en el resto del sitio.
2. **Given** una fiesta sugerida, **When** Ana la agrega con sesión, **Then** el diálogo propone el viaje y
   el día de su edición (spec 005).
3. **Given** sesión iniciada, **When** Ana pulsa «Crear viaje con estas fechas», **Then** se crea el viaje
   con la fecha y los días elegidos y se abre su página.

---

### User Story 3 - Clima real con caché (Priority: P2)

El clima sale de Open-Meteo por una ruta del sitio: pronóstico para viajes que empiezan en 16 días o
menos y clima típico para los demás. La respuesta queda en caché.

**Why this priority**: sin clima las sugerencias igual funcionan, pero el paso 2 pierde su razón de ser.

**Independent Test**: pedir dos veces el clima de las mismas fechas y ver que la segunda sale de
CloudFront.

**Acceptance Scenarios**:

1. **Given** una fecha a 10 días, **When** se pide el clima, **Then** la respuesta es de pronóstico.
2. **Given** una fecha a tres meses, **When** se pide el clima, **Then** la respuesta es el clima típico
   del mes.
3. **Given** Open-Meteo caído, **When** Ana usa el asistente, **Then** el paso 2 dice que el clima no está
   disponible y las sugerencias salen sin ordenarse por clima.

---

### User Story 4 - Encontrar el recomendador (Priority: P3)

El recomendador está en el menú principal y en «Mi viaje» cuando no hay nada guardado.

**Why this priority**: sin enlaces nadie llega a la página.

**Independent Test**: abrir el menú y llegar a `/recomendador`; abrir «Mi viaje» vacío y ver el enlace.

**Acceptance Scenarios**:

1. **Given** cualquier página, **When** Ana abre el menú, **Then** ve «Ideas», marcado cuando está en el
   recomendador (research D-09).
2. **Given** «Mi viaje» sin nada, **When** lo abre, **Then** ve un enlace al recomendador.

### Edge Cases

- Ninguna fiesta cae en las fechas: la región se muestra sin fiestas.
- Ningún lugar tiene el clima elegido: se muestran los más cercanos y se dice que no hay coincidencias exactas.
- Un viaje de 14 días que cruza de mes: el clima típico usa el mes del inicio.
- El pronóstico solo cubre 16 días: el clima del viaje es el de los días que cubre.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El asistente tiene 4 pasos en orden (fecha de inicio, clima, gustos y días), con «Paso n de
  4», «Siguiente» y «Atrás», y conserva lo elegido al moverse entre pasos.
- **FR-002**: La fecha de inicio va de hoy (hora de Colombia) a un año después.
- **FR-003**: El clima se elige entre cálido (temperatura media de 24 °C o más), templado (de 17 a 24 °C),
  frío (menos de 17 °C) o «me da igual», y cada opción dice cuántos lugares lo tienen en esas fechas.
- **FR-004**: Los gustos son naturaleza, cultura e historia, fiestas, comida y experiencias; hay que elegir
  al menos uno.
- **FR-005**: Los días son un fin de semana (3), una semana (7) o dos semanas (14), y dan 1, 2 o 3 regiones.
- **FR-006**: Cada región sugerida trae su clima en esas fechas, sus mejores lugares (sitios y
  experiencias), las fiestas cuyas ediciones tocan las fechas y, si eligió comida, sus platos.
- **FR-007**: Cada sugerencia tiene «Agregar a Mi viaje»; en las fiestas, con las fechas de su edición.
- **FR-008**: Con sesión, «Crear viaje con estas fechas» crea el viaje con la fecha de inicio y los días
  elegidos, con el nombre de las regiones, y abre su página.
- **FR-009**: `GET /api/clima/{desde}/{dias}` devuelve el clima de cada sitio y experiencia con
  coordenadas: pronóstico si `desde` está a 16 días o menos, o el clima típico del mes (promedio de los
  tres años anteriores). Cita Open-Meteo (CC BY 4.0).
- **FR-010**: La respuesta de pronóstico se guarda una hora en CloudFront y la de clima típico un día;
  si Open-Meteo falla, responde 503 sin caché.
- **FR-011**: Sin clima, el asistente sigue: el paso 2 lo dice y las sugerencias se ordenan sin clima.
- **FR-012**: Cada paso mueve el foco a su título y las sugerencias se anuncian; todo se usa con teclado.
- **FR-013**: Todo está en español y en inglés.
- **FR-014**: El menú principal (con el nombre «Ideas», research D-09) y «Mi viaje» vacío enlazan el
  recomendador.

### Key Entities

- **Preferencias**: fecha de inicio, clima, gustos y días.
- **Clima de un lugar**: máxima y mínima medias y, según el modo, probabilidad de lluvia o días de lluvia.
- **Sugerencia de región**: la región, su clima y sus lugares, fiestas y platos.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Una persona completa los cuatro pasos y ve sugerencias en menos de un minuto (E2E).
- **SC-002**: `/recomendador` cumple el presupuesto de la constitución: Lighthouse móvil de 90 o más, LCP
  de 2,5 s o menos y CLS de 0,1 o menos.
- **SC-003**: axe no encuentra violaciones en los pasos ni en las sugerencias.
- **SC-004**: La segunda petición del mismo clima sale de CloudFront sin invocar la función.
- **SC-005**: Con la API del clima caída, el asistente igual entrega sugerencias (E2E).

## Assumptions

- Open-Meteo no pide llave y su licencia (CC BY 4.0) exige citarlo.
- Las preferencias no se comparten por enlace: viven en el estado local del asistente.
- El recomendador sugiere del catálogo que ya existe (30 sitios, 12 experiencias, 24 fiestas, 18 platos).
