# Feature Specification: Cómo está hecho

**Feature Branch**: `011-como-esta-hecho`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Página interactiva de arquitectura con modo de renderizado por ruta (generado
desde el build), web-vitals de la sesión en vivo y pasos de DevTools; RUM (`useReportWebVitals` →
`/api/rum` → métricas de CloudWatch)"

## Clarifications

### Session 2026-11-30

- Q: ¿Dónde va el enlace a la página? → A: en el pie de página, junto a «Créditos» y «Calendario». El menú
  principal no tiene espacio (spec 009, research D-09).
- Q: ¿Cómo llegan las métricas a CloudWatch? → A: `/api/rum` escribe una línea en formato EMF (*Embedded
  Metric Format*) en el registro de la función y CloudWatch extrae las métricas. Sin dependencia ni
  permiso nuevos (research D-01).
- Q: ¿Qué muestra el panel de métricas? → A: las cinco métricas de la visita, en vivo y con su umbral. El
  p75 de todas las visitas va en un tablero de CloudWatch creado con Terraform.
- Q: ¿Cuántos laboratorios de DevTools lleva la página? → A: seis: HTML del servidor frente al hidratado,
  modos de renderizado, caché por capas, payload RSC, Web Vitals y estado.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Entender por dónde pasa una petición (Priority: P1)

Una profesora abre «Cómo está hecho» desde el pie de página y recorre las capas por las que pasa una
petición: el navegador, el Worker de Cloudflare, CloudFront, S3, Lambda con Next.js, los datos y
CloudWatch. En cada capa lee qué hace y qué mirar en DevTools para comprobarlo.

**Why this priority**: es la razón de la página: explicar la arquitectura con evidencia que cualquiera puede
revisar.

**Independent Test**: abrir la página desde el pie y desplegar «CloudFront»: dice qué hace y que la
cabecera `x-cache` muestra si la respuesta salió de la caché.

**Acceptance Scenarios**:

1. **Given** cualquier página, **When** la profesora pulsa «Cómo está hecho» en el pie, **Then** llega a
   `/como-esta-hecho` (o a `/en/como-esta-hecho` en inglés).
2. **Given** el diagrama, **When** despliega una capa, **Then** ve qué hace y qué cabecera o panel de
   DevTools la muestra.
3. **Given** el teclado o un navegador sin JavaScript, **When** recorre el diagrama, **Then** puede
   desplegar cada capa.

---

### User Story 2 - Ver cómo se genera cada ruta (Priority: P1)

Una tabla lista las rutas del build publicado con su modo: estática, ISR (cada cuánto se regenera) o
dinámica, cuántas páginas se generaron y cuánto JavaScript carga la primera visita. Sale del build que
corre, no de una lista escrita a mano.

**Why this priority**: el modelo de renderizado es el centro de la arquitectura de la E2 y la guía de
DevTools lo usa.

**Independent Test**: la tabla muestra `/[locale]/calendario` como ISR de 3600 s, `/[locale]/sitios/[slug]`
como estática con 60 páginas y `/[locale]/mi-viaje/[tripId]` como dinámica.

**Acceptance Scenarios**:

1. **Given** el build publicado, **When** se abre la página, **Then** la tabla muestra todas las rutas del
   build con su tipo y su modo.
2. **Given** una spec que agrega una ruta, **When** se publica, **Then** la ruta aparece sin tocar esta
   página.
3. **Given** que la API de rutas no responde, **When** se abre la página, **Then** la tabla dice que no
   está disponible y el resto de la página funciona.

---

### User Story 3 - Ver las métricas de la visita en vivo (Priority: P1)

Un panel muestra LCP, INP, CLS, FCP y TTFB de la visita, cada una con su valor, su calificación (buena,
mejorable o mala) y la página que la midió. Mientras una métrica no llega, el panel dice cuándo se fija.

**Why this priority**: muestra en vivo lo que el RUM envía a CloudWatch y apoya el laboratorio de Web
Vitals.

**Independent Test**: abrir la página y ver TTFB y FCP con su calificación; hacer clic y ver LCP; cambiar de
pestaña y volver para ver INP y CLS.

**Acceptance Scenarios**:

1. **Given** la página recién cargada, **When** termina de pintar, **Then** se ven TTFB y FCP.
2. **Given** un clic o una tecla, **When** la librería fija el LCP, **Then** el panel lo muestra.
3. **Given** que la pestaña se oculta y vuelve, **When** se reportan INP y CLS, **Then** el panel los
   muestra.
4. **Given** una métrica que aún no llega, **When** se ve el panel, **Then** dice «pendiente» y cuándo se
   fija.

---

### User Story 4 - Métricas reales de los visitantes en CloudWatch (Priority: P1)

Cada página del sitio reporta sus métricas a `/api/rum` en un solo envío cuando la pestaña se oculta. La
ruta las valida y las escribe en el registro con formato EMF; CloudWatch las convierte en métricas del
namespace `ViajaCol/RUM` y un tablero muestra el p75.

**Why this priority**: es el RUM del plan (trazabilidad de la E2) y la evidencia de producción.

**Independent Test**: visitar dos páginas en producción, cambiar de pestaña y ver las métricas en el tablero
en menos de cinco minutos.

**Acceptance Scenarios**:

1. **Given** una visita, **When** la pestaña se oculta, **Then** se envía un solo beacon con las métricas
   que aún no se enviaron.
2. **Given** un cuerpo inválido, demasiado grande, enviado desde otro sitio o una ráfaga, **When** llega a
   `/api/rum`, **Then** responde 400, 413, 403 o 429 y no registra nada.
3. **Given** «Do Not Track» o Global Privacy Control activos, **When** se oculta la pestaña, **Then** no se
   envía nada.
4. **Given** el tablero, **When** se abre, **Then** muestra el p75 de las cinco métricas y el de cada ruta.

---

### User Story 5 - Seguir los laboratorios de DevTools (Priority: P2)

Seis laboratorios cortos, cada uno con objetivo, pasos y qué observar, guían la revisión del sitio con
Chrome DevTools.

**Why this priority**: apoyan la guía de DevTools y el segmento del video; el resto de la página no depende
de ellos.

**Independent Test**: seguir el laboratorio «Caché por capas» y encontrar `x-cache` y `cf-cache-status` en
la pestaña Network.

**Acceptance Scenarios**:

1. **Given** la página, **When** se abre un laboratorio, **Then** muestra objetivo, pasos y qué observar.

### Edge Cases

- `/api/rutas` sin manifiestos del build (en `next dev`): responde 503 y la tabla lo dice.
- Rutas con identificadores (`/mi-viaje/<id>`, `/viaje/<shareId>`): el RUM guarda solo la plantilla de la
  ruta, nunca el identificador.
- Navegadores sin navegación suave en web-vitals: solo se mide la carga completa de la página.
- Navegadores que no reportan INP o LCP (Safari, Firefox): el envío lleva las métricas que haya.
- Un bot que no ejecuta JavaScript no envía RUM.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La página `/como-esta-hecho` (español) y `/en/como-esta-hecho` (inglés) es estática.
- **FR-002**: El pie de página enlaza la página en los dos idiomas.
- **FR-003**: El diagrama muestra las capas de una petición (navegador, Worker, CloudFront, S3, Lambda con
  Next.js, datos y servicios, CloudWatch); cada capa se despliega con qué hace y qué mirar en DevTools,
  sin JavaScript.
- **FR-004**: `GET /api/rutas` lee los manifiestos del build que corre (`prerender-manifest.json`,
  `app-path-routes-manifest.json` y, si está, `diagnostics/route-bundle-stats.json`) y devuelve cada ruta
  con su tipo (página, ruta de API o manejador, ruta interceptada), su modo (estática, ISR con sus segundos,
  dinámica), las páginas generadas y el JavaScript de la primera carga.
- **FR-005**: La tabla de la página muestra esas rutas con una leyenda de los modos y cómo verlos en
  DevTools.
- **FR-006**: Un componente del layout escucha `useReportWebVitals` en todas las páginas, guarda cada
  métrica en un store compartido (Zustand) y la pone en la cola del RUM.
- **FR-007**: El panel muestra las cinco métricas de la navegación más reciente con su valor, su
  calificación (umbrales de web.dev) y la página que las midió, o «pendiente» con su explicación.
- **FR-008**: El envío usa `navigator.sendBeacon` (o `fetch` con `keepalive`) cuando la pestaña se oculta o
  se cierra; lleva las métricas no enviadas (cada una una sola vez) y hasta 10 navegaciones. No envía nada
  con «Do Not Track» o Global Privacy Control, ni desde navegadores automatizados (`navigator.webdriver`).
  La tasa de muestreo es configurable (100 %).
- **FR-009**: `POST /api/rum` acepta solo envíos del mismo origen, con un cuerpo de 4 KB o menos, validado
  con Zod; convierte cada página en la plantilla de ruta del build y limita cada instancia a 30
  navegaciones por minuto. Responde 204, 400, 403, 413 o 429, siempre con `Cache-Control: no-store`.
- **FR-010**: Cada navegación aceptada escribe una línea EMF: namespace `ViajaCol/RUM`, dimensión
  `Zone=web`, métricas LCP, INP, FCP y TTFB en milisegundos y CLS sin unidad. La plantilla de la ruta, el
  idioma, el tipo de navegación y la calificación van como propiedades, no como dimensiones.
- **FR-011**: Un tablero de CloudWatch, en Terraform, muestra el p75 de las cinco métricas, el número de
  muestras y el p75 por ruta (Logs Insights).
- **FR-012**: La página tiene seis laboratorios de DevTools con objetivo, pasos y qué observar.
- **FR-013**: Todo el texto está en español y en inglés.
- **FR-014**: Todo se usa con teclado y axe no encuentra violaciones.
- **FR-015**: El RUM no usa cookies ni guarda la IP, el navegador o identificadores; la página lo explica.

### Key Entities

- **Ruta del build**: plantilla, tipo, modo, segundos de revalidación, páginas generadas y JavaScript
  inicial.
- **Métrica medida**: nombre, valor, calificación, identificador, navegación y página.
- **Envío RUM**: versión y lista de navegaciones, cada una con su página, su tipo y sus métricas.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `/como-esta-hecho` y `/en/como-esta-hecho` cumplen el presupuesto de la constitución:
  Lighthouse móvil de 90 o más, LCP de 2,5 s o menos y CLS de 0,1 o menos.
- **SC-002**: axe no encuentra violaciones en la página.
- **SC-003**: La tabla tiene las mismas rutas y modos que la salida de `next build`.
- **SC-004**: En producción, las métricas de una visita llegan a CloudWatch (`ViajaCol/RUM`) en menos de
  cinco minutos.
- **SC-005**: El RUM crea 5 métricas personalizadas (dentro de las 10 gratuitas) y, con el límite por
  instancia, el peor caso sostenido cuesta menos de US$3 al mes en registros.
- **SC-006**: La prueba de humo comprueba la página, la API de rutas y el rechazo de envíos inválidos.

## Assumptions

- El tráfico es bajo (prototipo académico), así que se reporta el 100 % de las visitas.
- La cuenta no tiene otras métricas personalizadas.
- Las otras specs pueden agregar rutas; la tabla y el RUM las toman del build.
