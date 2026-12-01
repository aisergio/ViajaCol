# Feature Specification: Mapa 3D de sitios

**Feature Branch**: `008-mapa-3d`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Script de GeoJSON, mapa 3D diferido con póster y alternativa 2D,
sincronizado con Sitios"

## Clarifications

### Session 2026-11-30

- Q: ¿Con qué librería se dibuja el 3D? → A: React Three Fiber 9.8 con three 0.187, como dicen el plan y
  la constitución. Van en un fragmento aparte que se descarga solo cuando la persona pulsa «Ver en 3D».
- Q: ¿Qué base cartográfica se usa? → A: Natural Earth 1:10m (límites de departamentos, dominio
  público). Un script la simplifica y la guarda en el repositorio: el mapa no pide nada a otros dominios
  ni cambia la CSP. Natural Earth se acredita en el mapa y en Créditos.
- Q: ¿Dónde vive el mapa y cómo se sincroniza con la lista de Sitios? → A: en su propia página, `/mapa`,
  con el póster 2D y la lista de sitios lado a lado. Usa los mismos filtros de Sitios en la URL
  (`?region=&q=`) y guarda la selección en `?sitio=`. «Ver en el mapa» (en Sitios) y «Ver como lista»
  (en el mapa) conservan los filtros, y «Ver ficha» abre la ventana de la ficha.
- Q: El catálogo pone Valle del Cauca, Cauca y Nariño en Andina y en Pacífica. ¿Cómo se dibujan? → A:
  solo en Pacífica.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver los sitios en el mapa y elegir uno (Priority: P1)

Ana quiere saber dónde queda cada sitio. Abre el mapa, ve los 30 sitios sobre los departamentos
coloreados por región y elige uno, desde la lista o desde su marcador.

**Why this priority**: es la funcionalidad; sin ella no hay mapa.

**Independent Test**: abrir `/mapa`, elegir «Valle de Cocora» en la lista y ver su marcador resaltado y
«Ver ficha».

**Acceptance Scenarios**:

1. **Given** `/mapa`, **When** carga, **Then** se ven el mapa 2D con 30 marcadores y la lista de los 30
   sitios, sin descargar la librería 3D.
2. **Given** la lista, **When** Ana elige un sitio, **Then** su marcador se resalta, la URL guarda
   `?sitio=` y aparece «Ver ficha», que abre la ficha en la ventana.
3. **Given** el mapa, **When** Ana pulsa un marcador, **Then** ese sitio queda elegido en la lista.
4. **Given** un enlace con `?sitio=`, **When** se abre, **Then** el sitio llega elegido.

---

### User Story 2 - Filtros compartidos con Sitios (Priority: P1)

Los filtros del mapa son los de la lista de Sitios (región y texto) y viven en la misma URL, así que Ana
pasa de la lista al mapa y de vuelta sin perderlos.

**Why this priority**: el plan pide que el mapa y la lista estén sincronizados.

**Independent Test**: filtrar «Caribe» en `/sitios`, pulsar «Ver en el mapa» y ver solo los sitios del
Caribe.

**Acceptance Scenarios**:

1. **Given** el mapa, **When** Ana elige «Caribe», **Then** la lista muestra solo los sitios del Caribe,
   los demás marcadores se atenúan y la URL guarda `?region=caribe`.
2. **Given** `/sitios?region=caribe`, **When** Ana pulsa «Ver en el mapa», **Then** llega a
   `/mapa?region=caribe` con el filtro puesto, y «Ver como lista» la devuelve a `/sitios?region=caribe`.
3. **Given** un sitio elegido, **When** un filtro lo deja por fuera, **Then** deja de estar elegido.
4. **Given** filtros sin resultados, **When** se aplican, **Then** se dice que no hay sitios y se ofrece
   «Quitar filtros».

---

### User Story 3 - Ver el mapa en 3D cuando se pide (Priority: P2)

El mapa empieza en 2D (un póster liviano). Si Ana pulsa «Ver en 3D», se descarga la librería y aparecen
los departamentos en relieve, con su región elevada y los mismos marcadores.

**Why this priority**: es lo vistoso del prototipo, pero el 2D ya cubre la funcionalidad.

**Independent Test**: pulsar «Ver en 3D», pulsar un marcador y ver el sitio elegido en la lista.

**Acceptance Scenarios**:

1. **Given** `/mapa`, **When** Ana no ha pulsado «Ver en 3D», **Then** no se ha descargado nada del 3D.
2. **Given** el póster, **When** pulsa «Ver en 3D», **Then** el mapa 3D aparece en el mismo espacio, sin
   mover el resto de la página, con la región elegida elevada.
3. **Given** la vista 3D, **When** pulsa un marcador o un departamento, **Then** cambian la selección o la
   región en la lista y en la URL.
4. **Given** un equipo sin WebGL, **When** pulsa «Ver en 3D», **Then** un mensaje lo explica y el mapa
   sigue en 2D.
5. **Given** la vista 3D, **When** pulsa «Ver en 2D», **Then** vuelve el póster.

---

### User Story 4 - Datos del mapa abiertos (Priority: P3)

Los sitios del mapa se publican como GeoJSON, generado por un script a partir del catálogo.

**Why this priority**: es la fuente de datos del mapa y un dato abierto útil, pero no cambia la
experiencia.

**Independent Test**: descargar `/geo/sitios.geojson` y contar 30 puntos.

**Acceptance Scenarios**:

1. **Given** el sitio publicado, **When** se pide `/ViajaCol/geo/sitios.geojson`, **Then** responde un
   GeoJSON con 30 puntos y el tipo `application/geo+json`.
2. **Given** un cambio en las coordenadas del catálogo, **When** corren las pruebas, **Then** fallan
   hasta que se vuelve a generar el archivo.

### Edge Cases

- Un `?sitio=` que no existe o un `?region=` inválido se ignoran sin error.
- San Andrés y Providencia quedan lejos del continente: se dibujan en su lugar, sin recuadro aparte.
- Se pierde el contexto WebGL o falla la carga: vuelve el 2D con un mensaje.
- Sin JavaScript se ven el póster y la lista completa, y los enlaces funcionan.
- En el celular el mapa va encima de la lista; el 3D ocupa la misma caja que el póster.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `/mapa` y `/en/mapa` son páginas estáticas con el mapa 2D (33 departamentos coloreados
  por región, 30 marcadores) y la lista de sitios.
- **FR-002**: Los departamentos toman la región del catálogo (`regiones.json`); Valle del Cauca, Cauca y
  Nariño, que el catálogo pone en dos regiones, se dibujan en Pacífica.
- **FR-003**: Los filtros de región y texto son los de Sitios, viven en la URL (`?region=&q=`), se
  combinan con «y» y muestran el conteo y «Quitar filtros».
- **FR-004**: La selección vive en `?sitio=`: la lista y el mapa la resaltan y «Ver ficha» abre la ficha
  en la ventana con URL propia (spec 004).
- **FR-005**: «Ver en el mapa» (en `/sitios`) y «Ver como lista» (en `/mapa`) conservan los filtros.
- **FR-006**: La librería 3D se descarga solo al pulsar «Ver en 3D».
- **FR-007**: La vista 3D muestra los departamentos en relieve (la región elegida más alta), los
  marcadores y una órbita con límites. Un clic en un marcador lo elige y un clic en un departamento filtra
  su región. «Ver en 2D» vuelve al póster.
- **FR-008**: Sin WebGL, o si el 3D falla, el mapa sigue en 2D con un mensaje.
- **FR-009**: Todo se hace con teclado mediante los filtros y la lista. El mapa tiene un nombre
  accesible y la carga del 3D se anuncia. Con movimiento reducido no hay animaciones.
- **FR-010**: `scripts/geo/build-map.ts` genera los departamentos simplificados y proyectados
  (`packages/content/data/geo/departamentos.json`) y el GeoJSON de los sitios
  (`apps/web/public/geo/sitios.geojson`), con las mismas coordenadas que usa el clima de la spec 009.
  Una prueba falla si el GeoJSON no coincide con el catálogo.
- **FR-011**: El mapa y Créditos acreditan Natural Earth.
- **FR-012**: Todo está en español y en inglés.
- **FR-013**: El menú marca «Sitios» en `/mapa`; no se agrega otro enlace al menú (spec 009, D-09).

### Key Entities

- **Departamento**: nombre, región y contornos proyectados.
- **Sitio en el mapa**: slug, nombre, lugar, región y posición en el mapa.
- **Vista del mapa**: 2D, cargando, 3D, sin WebGL o con error.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `/sitios` y `/mapa`, en español y en inglés, cumplen el presupuesto de la constitución:
  Lighthouse móvil de 90 o más, LCP de 2,5 s o menos y CLS de 0,1 o menos.
- **SC-002**: Antes de pulsar «Ver en 3D» no se descarga ningún byte de three ni de React Three Fiber
  (E2E y Network).
- **SC-003**: axe no encuentra violaciones en la vista 2D ni en la 3D.
- **SC-004**: Lo que se descarga al pulsar «Ver en 3D» pesa 270 KB o menos con gzip (React Three
  Fiber importa three completo; research D-01).
- **SC-005**: El mapa y la lista se sincronizan en los dos sentidos (E2E).

## Assumptions

- La escala 1:10m de Natural Earth basta para un mapa del país entero en una pantalla.
- Los sitios y sus coordenadas son los del catálogo (spec 004); el mapa no agrega lugares.
- La portada no se toca: la spec 010 trabaja en ella en paralelo.
