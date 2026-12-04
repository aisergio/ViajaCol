# Feature Specification: Microfrontends por zonas

**Feature Branch**: `014-microfrontends`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Evolución del front-end de Viaja Colombia hacia microfrontends (Entrega 3).
Dividir el monolito apps/web en zonas Next.js Multi-Zones enrutadas en el borde: la zona principal «web»
(portada, contenido, destinos, Mi viaje, cuenta, Cómo está hecho) y la zona «eventos» (lista y ficha de
fiestas, calendario y la API /api/fiestas), dejando lista la plataforma para la zona «guias» de la spec
015. Cada zona es una app Next.js propia con su assetPrefix, su función Lambda con alias live y versiones
(despliegue atómico y restauración), su pipeline con filtros de ruta y sus datos (la tabla de eventos solo
la lee la zona eventos). Las direcciones públicas no cambian. Gobernanza: shell y design system
compartidos como paquetes, contratos versionados en Zod (mapa de zonas, API de fiestas, API de Mi viaje
para agregar desde otra zona, RUM), una sola sesión compartida (cookie en /ViajaCol), enlaces entre zonas
con <a> y Speculation Rules para que la recarga se sienta inmediata, RUM con la dimensión de zona y
cabecera de zona para DevTools. OpenTelemetry queda fuera (recorte 2 del plan)."

## Clarifications

### Session 2026-12-04

El usuario delegó las decisiones con un valor por defecto razonable: cada respuesta es la recomendación
aplicada y queda para su revisión en el PR.

- Q: ¿Cómo se cambia un contrato entre zonas sin romper a quien lo consume? → A: los cambios compatibles
  (campos nuevos opcionales) entran en la misma versión; un cambio incompatible publica una versión nueva
  al lado de la anterior, y la anterior se retira cuando ninguna zona la usa. Las pruebas del contrato
  viven en el paquete de contratos y en cada zona consumidora.
- Q: ¿Quién es dueño del contenido de las fiestas (textos y fotos), que también usan el buscador, la
  portada y «Mi viaje»? → A: un paquete de contenido compartido, de solo lectura y versionado con el
  repositorio, con un único dueño (el equipo de contenido). La zona de eventos es dueña de las ediciones
  (fechas) y de su API. Un cambio en el contenido publica todas las zonas.
- Q: ¿Se sigue abriendo la foto de una fiesta en ventana cuando se llega desde una página de la zona web?
  → A: no. Desde otra zona se abre la ficha completa; la ventana solo aparece al navegar dentro de la zona
  de eventos (desde la lista o el calendario). Es un ajuste visible que se documenta en la entrega.
- Q: ¿Cuándo se prepara por adelantado la página de otra zona? → A: con intención moderada: el puntero
  detenido sobre el enlace (unos 200 ms), el foco del teclado o el inicio del toque. Solo páginas públicas
  y nunca al cargar la página, para no gastar peticiones que nadie usa.
- Q: ¿Qué se acepta si una zona se restaura a una versión con un shell anterior? → A: una diferencia
  temporal en la cabecera o el pie de esa zona hasta su siguiente publicación. Los cambios del shell se
  publican en todas las zonas a la vez y una restauración nunca toca las demás zonas.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Recorrer el sitio sin notar la división (Priority: P1)

Una visitante entra a la portada, abre Fiestas desde el menú, mira el calendario y vuelve a Sitios. Las
fiestas y el calendario ahora los sirve otra aplicación, la zona de eventos, pero ella no lo nota: las
direcciones son las de siempre, la cabecera y el pie son idénticos, sigue en su idioma y con su tema, y si
inició sesión la cabecera la sigue reconociendo. Al pasar de una zona a otra el documento se recarga; si el
navegador lo permite, la página de destino ya está preparada y aparece sin espera.

**Why this priority**: es la condición para dividir sin romper nada. La división responde a una necesidad
de organización y quien visita el sitio no debe pagarla.

**Independent Test**: abrir la portada, pulsar «Fiestas» en el menú y comprobar en DevTools que el
documento llegó con la cabecera de la zona `eventos`, que la cabecera visual es la misma y que «Fiestas»
queda marcado; volver con «Sitios» y ver la zona `web`.

**Acceptance Scenarios**:

1. **Given** la portada, **When** pulsa «Fiestas» en el menú, **Then** llega a `/ViajaCol/fiestas`, servida
   por la zona de eventos, con la misma cabecera, el mismo pie y «Fiestas» marcado.
2. **Given** un enlace guardado a `/ViajaCol/fiestas/{slug}`, a `/ViajaCol/calendario` o a sus versiones en
   inglés, **When** lo abre, **Then** responde con el mismo contenido que antes de la división.
3. **Given** que navega en inglés, **When** pasa de `/en/sitios` a `/en/fiestas`, **Then** sigue en inglés y
   el selector de idioma funciona en las dos zonas.
4. **Given** que inició sesión, **When** abre el calendario, **Then** la cabecera muestra su cuenta sin
   pedirle que entre otra vez.
5. **Given** un navegador compatible, **When** deja el puntero sobre un enlace a otra zona y luego lo pulsa,
   **Then** la página de destino aparece sin pantalla en blanco, porque ya estaba preparada.
6. **Given** la lista de fiestas, **When** abre una fiesta, **Then** la navegación ocurre dentro de la zona,
   sin recargar el documento, y la foto se abre en ventana como antes.
7. **Given** el tema oscuro elegido en una zona, **When** pasa a la otra, **Then** la página pinta con el
   tema oscuro desde el primer cuadro.
8. **Given** una página de la zona web (la portada o un resultado del buscador), **When** abre una fiesta,
   **Then** carga la ficha completa de la zona de eventos, sin ventana.

---

### User Story 2 - Agregar una fiesta a «Mi viaje» desde la zona de eventos (Priority: P1)

Un usuario con sesión pulsa «Agregar a Mi viaje» en una fiesta del calendario. Ve sus viajes, con primero
los que se cruzan con las fechas de la fiesta y el día sugerido; elige uno y la fiesta queda en su viaje,
que vive en la zona web. Sin sesión, la fiesta va al borrador del navegador, el mismo que muestra «Mi
viaje».

**Why this priority**: es el flujo de negocio que cruza dos dominios. Demuestra que las zonas cooperan por
contratos y no compartiendo código de servidor.

**Independent Test**: con sesión, agregar una fiesta desde `/calendario` y verla en el viaje elegido en
`/mi-viaje/{id}`; sin sesión, agregarla desde la ficha y verla en el borrador de `/mi-viaje`.

**Acceptance Scenarios**:

1. **Given** una sesión y un viaje que se cruza con la fiesta, **When** la agrega desde el calendario,
   **Then** el diálogo propone ese viaje y ese día; al confirmar, el viaje muestra la fiesta en ese día.
2. **Given** que no hay sesión, **When** agrega una fiesta desde la ficha o desde el calendario, **Then**
   queda en el borrador del navegador y `/mi-viaje` la muestra.
3. **Given** que la sesión venció con el diálogo abierto, **When** confirma, **Then** la fiesta va al
   borrador y se le avisa, sin perderla.
4. **Given** una petición a la interfaz de viajes desde otro sitio, sin sesión, con datos inválidos o para
   un viaje ajeno, **When** llega, **Then** se rechaza con 403, 401, 400 o 404 y no se escribe nada.

---

### User Story 3 - Publicar una zona sin tocar las otras (Priority: P1)

El equipo de eventos cambia el calendario y fusiona su PR. El pipeline detecta que solo cambió su
aplicación, la compila y, con la aprobación de producción, publica solo esa zona; la zona web sigue con la
misma versión. Si algo sale mal, el operador restaura la versión anterior de eventos en menos de un
minuto, sin recompilar y sin afectar a web. Un cambio en un paquete compartido publica todas las zonas.

**Why this priority**: el despliegue independiente es la razón de ser de los microfrontends y la evidencia
técnica que pide la rúbrica.

**Independent Test**: fusionar un cambio solo en la zona de eventos y comprobar que el pipeline publica
solo eventos y que la versión que informa la zona web no cambió; después restaurar eventos y medir el
tiempo.

**Acceptance Scenarios**:

1. **Given** un cambio solo en la aplicación de eventos, **When** llega a `main`, **Then** el pipeline
   compila y publica solo eventos, y la versión de web es la misma antes y después.
2. **Given** un cambio en un paquete compartido, en las dependencias o en los scripts de publicación,
   **When** llega a `main`, **Then** se publican todas las zonas.
3. **Given** eventos en su versión N, **When** el operador pide restaurar eventos, **Then** en menos de un
   minuto eventos sirve la versión anterior y web no cambia.
4. **Given** una zona recién publicada, **When** corre su prueba de humo, **Then** confirma el commit que
   sirve la zona, sus páginas y sus cabeceras.
5. **Given** que la publicación de una zona falla, **When** termina el pipeline, **Then** las demás zonas
   siguen con su versión.

---

### User Story 4 - Cada zona es dueña de sus datos y de sus contratos (Priority: P2)

Solo la zona de eventos puede leer las fechas de las fiestas. La zona web las consume por la API pública
versionada, como cualquier otro cliente. Los contratos entre zonas (mapa de zonas, API de fiestas,
interfaz de viajes, sesión y métricas) están versionados y se validan en las fronteras; si alguien rompe
un contrato, fallan las pruebas de todas las zonas que lo usan. El mapa de zonas es la única fuente de
verdad del enrutamiento.

**Why this priority**: sin propiedad de los datos ni contratos explícitos, la división sería un monolito
distribuido. Es la base de la gobernanza que evalúa la rúbrica.

**Independent Test**: revisar que la zona web no tiene permiso sobre la tabla de eventos; dejar sin
respuesta la API de fiestas en local y ver que el viaje sigue mostrando las fiestas por mes; romper un
campo del contrato y ver fallar las pruebas de las dos zonas.

**Acceptance Scenarios**:

1. **Given** los permisos de la zona web, **When** se revisan, **Then** no incluyen la lectura de las
   ediciones de las fiestas.
2. **Given** un viaje que necesita las fiestas de sus fechas, **When** la zona web las pide, **Then** usa la
   API pública con una caché de hasta una hora; si no responde, compara por mes como hoy.
3. **Given** un cambio incompatible en un contrato, **When** corren las pruebas, **Then** fallan en las zonas
   que lo consumen.
4. **Given** una ruta nueva en el mapa de zonas, **When** se aplica la infraestructura y se publica,
   **Then** el borde, los enlaces, las reglas de precarga, el pipeline y el enrutador local la siguen sin
   editar cada lugar.

---

### User Story 5 - Observar cada zona por separado (Priority: P2)

Las métricas reales de los visitantes llevan la zona y el tablero muestra el p75 de cada una. Cada
respuesta dice qué zona la produjo, así que en DevTools se ve un documento y un prefijo de recursos por
zona. La guía de DevTools trae un laboratorio para verlo.

**Why this priority**: la observabilidad distribuida es parte de la gobernanza de los microfrontends y da
la evidencia para el video.

**Independent Test**: visitar el calendario y una ficha de sitio en producción, cambiar de pestaña y ver en
el tablero las métricas de `eventos` separadas de las de `web`; en DevTools, ver la cabecera de zona y la
ruta de los recursos de cada documento.

**Acceptance Scenarios**:

1. **Given** una visita al calendario, **When** la pestaña se oculta, **Then** el envío de métricas lleva la
   zona `eventos` y el tablero la muestra aparte.
2. **Given** DevTools abierto en `/fiestas` y en `/sitios`, **When** se mira la pestaña Network, **Then**
   cada documento trae su cabecera de zona y sus scripts salen del prefijo de su zona.
3. **Given** un envío de métricas con una zona desconocida, **When** llega, **Then** se rechaza con 400.

---

### User Story 6 - «Cómo está hecho» muestra las zonas (Priority: P3)

La página de arquitectura dibuja las zonas detrás del borde y su tabla de rutas dice a qué zona pertenece
cada ruta, combinando lo que publica el build de cada zona.

**Why this priority**: convierte la división en evidencia que la profesora puede revisar en el sitio.
Depende de las historias anteriores.

**Independent Test**: abrir `/como-esta-hecho` y ver el calendario como ruta ISR de la zona `eventos` y
`/[locale]/sitios/[slug]` como ruta estática de la zona `web`.

**Acceptance Scenarios**:

1. **Given** la página, **When** carga la tabla, **Then** cada ruta muestra su zona y su modo, con las rutas
   de las dos zonas.
2. **Given** que la zona de eventos no responde, **When** carga la tabla, **Then** muestra las rutas de web y
   avisa que faltan las de eventos.

---

### User Story 7 - Trabajar con las zonas en local (Priority: P3)

Una desarrolladora arranca todas las zonas y un enrutador local con un solo comando. El enrutador
reproduce el del borde a partir del mapa de zonas, y las pruebas E2E recorren el sitio a través de él.

**Why this priority**: sin esto nadie puede probar la navegación entre zonas antes de publicar.

**Independent Test**: correr el comando, abrir `http://localhost:3000/ViajaCol/fiestas` y ver la zona de
eventos; abrir la portada y ver la zona web.

**Acceptance Scenarios**:

1. **Given** el comando de desarrollo de zonas, **When** termina de arrancar, **Then** el enrutador local
   envía cada ruta a su zona según el mapa.
2. **Given** las pruebas E2E, **When** corren, **Then** incluyen al menos un recorrido de web a eventos y de
   vuelta, con axe.

---

### Edge Cases

- Un enlace a otra zona nunca intenta la navegación interna de la aplicación: siempre carga el documento
  completo.
- Las reglas de precarga nunca preparan «Entrar», «Salir», «Mi cuenta» ni las páginas de un viaje, porque
  tienen efectos o contenido privado.
- Una pestaña abierta con una versión anterior de una zona sigue encontrando sus recursos después de una
  publicación o una restauración. Si pide datos de navegación de otra versión, recarga el documento.
- Si la zona de eventos falla, la zona web sigue funcionando. La portada personalizada y el recomendador ya
  toleran que la API de fiestas no responda.
- Una ficha de fiesta inexistente responde 404 con el mismo aspecto del sitio.
- `/ViajaCol/es/fiestas` redirige a `/ViajaCol/fiestas`, como cualquier ruta con el prefijo redundante.
- El buscador funciona en todas las zonas; un resultado de otra zona carga el documento completo.
- Un navegador sin reglas de precarga navega con normalidad (mejora progresiva).
- Al cerrar sesión en la zona web, la otra zona deja de mostrar la cuenta en su siguiente carga.
- La cabecera de zona no expone direcciones internas: solo el nombre de la zona.
- Una zona restaurada a una versión con un shell anterior puede mostrar por un tiempo una cabecera o un pie
  algo distintos de los de las otras zonas; se corrige con su siguiente publicación.
- Un cambio incompatible en un contrato nunca reemplaza la versión vigente: la nueva convive con ella
  hasta que ninguna zona la use.

## Requirements *(mandatory)*

### Functional Requirements

**Zonas y enrutamiento**

- **FR-001**: El sitio MUST servirse con dos aplicaciones que se compilan y se publican por separado
  («zonas»): `eventos` (lista y ficha de fiestas, calendario, API de fiestas y sus rutas de operación) y
  `web`, la zona principal, con todas las demás rutas.
- **FR-002**: Las direcciones públicas MUST NOT cambiar: `/ViajaCol/fiestas`, `/ViajaCol/fiestas/{slug}`,
  `/ViajaCol/calendario` y sus versiones `/en/` responden 200 con el mismo contenido, y
  `/ViajaCol/api/fiestas` conserva su contrato de respuesta.
- **FR-003**: El reparto de cada petición a su zona MUST ocurrir en el borde, por ruta, antes de llegar a
  cualquier aplicación. En producción ninguna zona reenvía peticiones a otra.
- **FR-004**: Un único mapa de zonas versionado MUST definir qué rutas pertenecen a cada zona y el prefijo
  de recursos de cada una. El enrutamiento del borde, los enlaces entre zonas, las reglas de precarga, el
  pipeline (detección de cambios, invalidación de caché y pruebas de humo) y el enrutador local MUST
  derivarse de él.
- **FR-005**: Cada zona MUST servir sus scripts y estilos bajo su propio prefijo, para que los recursos de
  zonas distintas nunca choquen. Los recursos de versiones anteriores MUST seguir disponibles después de
  publicar, para las restauraciones y las pestañas abiertas.
- **FR-006**: Cada respuesta de una zona MUST llevar una cabecera con el nombre de la zona, y cada zona MUST
  exponer el commit que tiene publicado.

**Shell y navegación**

- **FR-007**: Todas las zonas MUST mostrar la misma cabecera, el mismo pie, el enlace para saltar al
  contenido, el tema, el selector de idioma, el buscador y el acceso a la cuenta, tomados de un paquete
  compartido y con los mismos tokens de diseño.
- **FR-008**: Un enlace a una ruta de otra zona MUST cargar el documento completo; un enlace dentro de la
  misma zona MUST conservar la navegación interna, sin recargar.
- **FR-008a**: La foto de una fiesta MUST abrirse en ventana solo al navegar dentro de la zona de eventos;
  desde otra zona se abre la ficha completa.
- **FR-009**: En los navegadores que lo soportan, las páginas MUST declarar reglas para preparar por
  adelantado las páginas de otras zonas con intención moderada (el puntero detenido unos 200 ms sobre el
  enlace, el foco del teclado o el inicio del toque), nunca al cargar la página y nunca para «Entrar»,
  «Salir», «Mi cuenta» ni las páginas de los viajes.
- **FR-010**: El menú MUST marcar la sección activa en todas las zonas (Fiestas en las páginas de eventos).
- **FR-011**: El idioma MUST conservarse entre zonas (español sin prefijo, inglés bajo `/en/`) y el
  selector de idioma MUST funcionar en todas.

**Sesión y acciones entre zonas**

- **FR-012**: MUST existir una sola sesión: quien entra una vez es reconocido en todas las zonas. Entrar y
  salir siguen siendo flujos de la zona web.
- **FR-013**: Las zonas distintas de web MUST NOT tener el secreto de la sesión ni validar identidades por
  su cuenta; dependen de las interfaces de cuenta y de viajes de la zona web (mínimo privilegio).
- **FR-014**: La zona web MUST ofrecer una interfaz, usable desde cualquier zona, para listar los viajes del
  usuario y agregar un elemento del catálogo a uno de ellos. Valida la entrada, verifica la sesión y el
  origen del mismo sitio, toma el usuario de la sesión y responde 400, 401, 403, 404 o 409 según el caso.
- **FR-015**: «Agregar a Mi viaje» MUST comportarse igual en todas las zonas: con sesión, el diálogo lista
  los viajes y propone el día para las fiestas; sin sesión o con la sesión vencida, usa el borrador del
  navegador, compartido por todas las zonas.

**Propiedad de los datos y contratos**

- **FR-016**: Solo la zona de eventos MUST poder leer las ediciones de las fiestas. La zona web MUST obtener
  las fechas solo por la API pública de fiestas (contrato v1), con una caché de hasta una hora y con la
  comparación por mes de hoy si la API no responde.
- **FR-017**: Los contratos (mapa de zonas, API de fiestas, interfaz de viajes, sesión y envío de métricas)
  MUST estar versionados (v1), validarse en tiempo de ejecución en las fronteras y tener pruebas que fallen
  en cada zona consumidora si el contrato se rompe. Un cambio compatible (campos nuevos opcionales) entra en
  la misma versión; uno incompatible MUST publicarse como versión nueva al lado de la vigente.
- **FR-017a**: El contenido del catálogo (textos y fotos de sitios, fiestas, platos y experiencias) MUST
  seguir en un paquete compartido de solo lectura con un único dueño; la zona de eventos MUST ser dueña de
  las ediciones de las fiestas y de su API. Un cambio en ese paquete MUST publicar todas las zonas.

**Publicación**

- **FR-018**: Cada zona MUST tener su propia función con un alias estable sobre versiones publicadas.
  Publicar cambia el tráfico de forma atómica. Restaurar una versión anterior MUST tardar menos de un
  minuto, sin recompilar y sin cambiar las demás zonas.
- **FR-019**: El pipeline MUST detectar qué zonas cambiaron. Un cambio solo en la aplicación de una zona
  compila y publica solo esa zona; un cambio en paquetes compartidos, en las dependencias o en los scripts
  de publicación publica todas. La publicación de cada zona MUST pasar por la aprobación de producción y
  por una prueba de humo propia.
- **FR-020**: La ejecución manual del pipeline MUST permitir publicar o restaurar una zona elegida.
- **FR-021**: Si falla la publicación de una zona, la versión publicada de las demás MUST NOT cambiar.

**Observabilidad**

- **FR-022**: Las métricas reales de los visitantes MUST incluir la zona, el tablero MUST mostrar el p75 de
  cada zona y un envío con una zona desconocida MUST rechazarse.
- **FR-023**: Cada zona MUST tener sus propios registros y sus propias alarmas de errores.
- **FR-024**: El CI MUST comprobar los presupuestos de rendimiento y accesibilidad en al menos una página
  de cada zona.

**Desarrollo y evidencia**

- **FR-025**: Un solo comando MUST arrancar todas las zonas y un enrutador local que reproduce el reparto
  del borde a partir del mapa de zonas. Las pruebas E2E MUST cubrir al menos un recorrido entre zonas.
- **FR-026**: «Cómo está hecho» MUST mostrar las zonas en su diagrama y la zona de cada ruta en su tabla,
  combinando el build de cada zona.
- **FR-027**: MUST quedar documentados la decisión de integración (ADR: zonas enrutadas en el borde, con
  la comparación frente a la integración en cliente y el iframe), el laboratorio 11 de la guía de DevTools
  («microfrontends en la red») y la guía de aprendizaje de Multi-Zones y gobernanza.

### Key Entities

- **Zona**: aplicación que se compila y se publica por separado. Tiene un nombre, las rutas que le
  pertenecen (páginas y API), un prefijo de recursos, una versión publicada y un equipo responsable.
- **Mapa de zonas**: contrato versionado que asigna rutas a zonas. Es la fuente única del borde, los
  enlaces, la precarga, el pipeline y el enrutador local.
- **Contrato**: interfaz versionada entre zonas (API de fiestas v1, interfaz de viajes v1, sesión v1,
  métricas v1), con un esquema que se valida en las fronteras.
- **Versión publicada**: identificador inmutable del código de una zona (el commit) al que apunta el alias
  estable. Es la base de la restauración.
- **Envío de métricas**: las métricas de una navegación, con la zona que la sirvió.
- **Contenido del catálogo**: textos y fotos de las fichas, compartidos por todas las zonas en solo
  lectura, con un único dueño. Es distinto de las ediciones de las fiestas (fechas), que son de la zona de
  eventos.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100 % de las direcciones públicas de las secciones que cambian de zona responde con el
  mismo código y el mismo contenido que antes de la división.
- **SC-002**: En un navegador compatible, la página de otra zona aparece en menos de 1 segundo después de
  pulsar un enlace sobre el que el puntero se detuvo antes.
- **SC-003**: En el 100 % de las publicaciones de un cambio que solo toca la zona de eventos, la versión que
  informa la zona web es la misma antes y después.
- **SC-004**: Restaurar una zona a su versión anterior tarda menos de 1 minuto desde que se pide hasta que
  la zona la sirve, y la otra zona conserva su versión.
- **SC-005**: Un visitante con sesión sigue reconocido en el 100 % de las navegaciones entre zonas, sin
  volver a entrar.
- **SC-006**: Las páginas de las dos zonas cumplen los presupuestos de la constitución: puntaje de
  rendimiento ≥ 90 en móvil emulado, LCP ≤ 2,5 s, CLS ≤ 0,1 y cero violaciones automáticas de
  accesibilidad.
- **SC-007**: La zona web no tiene ningún permiso de lectura sobre las ediciones de las fiestas, y el 100 %
  de las fechas que usa llega por el contrato público.
- **SC-008**: El tablero muestra las métricas de la zona de eventos por separado menos de 5 minutos después
  de las visitas.
- **SC-009**: El costo mensual estimado sigue por debajo de US$10 con la zona nueva.

## Assumptions

- El dominio y la ruta base no cambian (`aisergio.dev/ViajaCol`). El Worker de Cloudflare sigue
  reenviando todo a la misma distribución, que es la que reparte por ruta.
- Las fotos del catálogo se sirven desde el almacenamiento de estáticos compartido (FR-017a); las vistas
  previas para redes siguen siendo un servicio de la zona web que las páginas de eventos referencian.
- La aprobación de producción sigue siendo un único entorno: una aprobación por ejecución cubre las zonas
  que publica. Un entorno por zona con sus propios revisores queda como opción de gobernanza en el
  documento.
- Pasar de una zona a otra recarga el documento. Es un costo aceptado y se mitiga con la precarga por
  intención.
- La sesión ya vive en una cookie del mismo sitio con ruta `/ViajaCol`, así que todas las zonas la reciben;
  la zona de eventos no la necesita en el servidor porque sus páginas son públicas y cacheables.
- La zona `guias` (spec 015) se agregará con una entrada en el mapa de zonas y su propia aplicación; esta
  spec deja listos el módulo de infraestructura, el pipeline por zonas y el enrutador local.
- Quedan fuera: las trazas de OpenTelemetry (recorte 2 del plan; la cabecera de zona, los registros por
  zona y el RUM cubren la observabilidad), el asistente con IA (spec 012), el pasaporte (spec 013) y la
  división de «Mi viaje» o «Cuenta» en zonas propias, que solo se describen en el documento de la entrega.
