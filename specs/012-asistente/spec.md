# Feature Specification: Asistente de viaje con IA

**Feature Branch**: `012-asistente`

**Created**: 2026-12-07

**Status**: Draft

**Input**: User description: "Spec 012 (rama 012-asistente ya creada): asistente de viaje con IA. Decisiones del
usuario (7 dic): (1) Alcance «Catálogo y Mi viaje»: responde en español o inglés sobre sitios, fiestas, platos,
experiencias y guías usando solo el contenido del catálogo, con enlaces a sus páginas; a quien tiene sesión lo
ayuda a armar su viaje (sugerencias que se agregan a Mi viaje). (2) Ubicación: un botón flotante del shell
compartido que abre el chat desde cualquier página de las tres zonas (web, eventos, guías). (3) Modelo: Workers AI
de Cloudflare desde ya, y en paralelo se pide la cuota de Amazon Nova 2 Lite en Bedrock; cambiar de proveedor debe
ser configuración, sin tocar el código. La 013 (pasaporte) se recortó. La E3 se entrega el 8 de diciembre."

## Clarifications

### Session 2026-12-07

Decisiones del usuario antes de escribir la spec:

- Q: ¿Qué hace el asistente? → A: «Catálogo y Mi viaje»: responde sobre el catálogo con enlaces a sus páginas y,
  a quien tiene sesión, lo ayuda a armar su viaje con sugerencias que se agregan a Mi viaje.
- Q: ¿Dónde vive en los microfrontends? → A: un botón flotante del shell compartido, en todas las páginas de las
  tres zonas.
- Q: ¿Con qué modelo? → A: Workers AI de Cloudflare desde ya. En paralelo se pide la cuota de Amazon Nova 2 Lite
  en Bedrock, que hoy está en 0; si AWS la aprueba, el proveedor se cambia por configuración.
- Q: ¿Y la spec 013 (pasaporte)? → A: se recorta; el informe la describe como trabajo futuro.

Recomendaciones aplicadas en `/speckit-clarify` (el usuario pidió no preguntar lo de bajo impacto):

- Q: ¿Qué zona atiende el servicio del asistente? → A: web, porque ya tiene la sesión y Mi viaje; eventos y guías
  lo llaman por el mismo origen (recomendación aplicada).
- Q: ¿Cómo se cuenta a cada visitante para los límites sin guardar datos personales? → A: con un hash de su IP con
  sal diaria, que vence en 24 horas; no se crean cookies nuevas (recomendación aplicada).
- Q: ¿Qué límites tiene el asistente? → A: 6 mensajes por minuto y 30 por día por visitante, y 250 mensajes por día
  para todo el sitio, que caben en la asignación gratuita diaria de Workers AI; los tres valores son configuración
  (recomendación aplicada).
- Q: ¿Cómo se entera un lector de pantalla de una respuesta que llega de forma progresiva? → A: el panel anuncia
  «Respondiendo…» y lee la respuesta completa al terminar, no palabra por palabra (recomendación aplicada).
- Q: ¿El borrador local de Mi viaje de quien no tiene sesión sirve como contexto? → A: no; solo los viajes de
  quien tiene sesión, leídos en el servidor (recomendación aplicada).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Preguntar por el catálogo desde cualquier página (Priority: P1)

Una persona que planea un viaje está en cualquier página del sitio: una ficha de sitio (web), el calendario de
fiestas (eventos) o una guía (guías). Pulsa el botón del asistente, escribe una pregunta en español o en inglés
(«¿Qué fiestas hay en el Caribe en febrero?», «What should I eat in the Pacific?») y recibe una respuesta corta
basada solo en el catálogo, con tarjetas que la llevan a las páginas de los sitios, fiestas, platos, experiencias o
guías que menciona.

**Why this priority**: es el valor principal del asistente y, por estar en el shell, demuestra un componente
compartido que funciona igual en las tres zonas.

**Independent Test**: abrir `/ViajaCol/guias/pacifica`, pulsar el botón, preguntar «¿Qué platos típicos tiene el
Pacífico?» y recibir una respuesta con tarjetas de platos del catálogo cuyos enlaces abren páginas existentes.
Repetir la apertura desde una página de web y otra de eventos.

**Acceptance Scenarios**:

1. **Given** cualquier página de cualquiera de las tres zonas, **When** la persona pulsa el botón del asistente,
   **Then** se abre un panel con un saludo y preguntas de ejemplo en el idioma de la página, el foco pasa al campo
   de texto, y `Esc` o el botón de cerrar lo cierran y devuelven el foco al botón.
2. **Given** el panel abierto, **When** la persona pregunta por sitios, fiestas, platos, experiencias o guías,
   **Then** la respuesta aparece de forma progresiva y trae hasta 4 tarjetas del catálogo, cada una con su nombre,
   su tipo y un enlace a su página en el idioma actual.
3. **Given** una pregunta sobre algo que el catálogo no tiene, **When** el asistente responde, **Then** dice que no
   tiene esa información y no inventa nombres, fechas ni enlaces.
4. **Given** una pregunta fuera del tema del sitio (programación, política, tareas escolares), **When** el
   asistente responde, **Then** se niega con amabilidad y propone preguntas sobre viajar por Colombia.
5. **Given** la página en inglés (`/en/...`), **When** la persona pregunta, **Then** la respuesta está en inglés y
   las tarjetas enlazan a las páginas en inglés.
6. **Given** una conversación en curso, **When** la persona navega a una página de otra zona en la misma pestaña,
   **Then** al abrir el panel la conversación sigue ahí.

---

### User Story 2 - Armar el viaje con el asistente (Priority: P1)

Una persona con sesión que tiene un viaje en «Mi viaje» le pide al asistente ideas para ese viaje («Tengo un viaje
al Pacífico del 25 de septiembre al 2 de octubre, ¿qué me recomiendas?»). El asistente usa las fechas y los lugares
de su viaje para sugerir sitios, fiestas que coinciden con las fechas, platos y experiencias, y cada tarjeta trae
«Agregar a Mi viaje» con el mismo flujo que ya existe en el catálogo.

**Why this priority**: es lo que el usuario eligió para la 012 («Catálogo y Mi viaje») y conecta el asistente con
el dominio de Mi viaje a través de su interfaz, como lo hacen las otras zonas.

**Independent Test**: con la cuenta de prueba y el viaje «Pacífico» (25 sep – 2 oct 2027), pedir recomendaciones,
agregar la fiesta de San Pacho desde una tarjeta (el diálogo dice «Coincide con tus fechas») y verla en el viaje.
Sin sesión, la misma tarjeta se comporta como «Agregar a Mi viaje» en el catálogo para quien no tiene sesión.

**Acceptance Scenarios**:

1. **Given** una persona con sesión y al menos un viaje, **When** pide recomendaciones para su viaje, **Then** la
   respuesta tiene en cuenta las fechas y los lugares de ese viaje y no muestra datos de viajes de otras personas.
2. **Given** una tarjeta de sitio, fiesta o experiencia en la respuesta, **When** la persona pulsa «Agregar a Mi
   viaje», **Then** se abre el mismo diálogo del catálogo (elegir viaje, aviso de fechas que coinciden) y el
   elemento queda en el viaje elegido.
3. **Given** un mensaje que le pide al asistente agregar, borrar o cambiar algo de Mi viaje por su cuenta
   (incluido un texto que intenta darle otras instrucciones), **When** el asistente responde, **Then** nada cambia
   en Mi viaje: solo la persona agrega, con su clic.
4. **Given** una persona sin sesión, **When** pide recomendaciones para «su viaje», **Then** el asistente responde
   sin datos personales y sus tarjetas se comportan como las del catálogo para quien no tiene sesión.

---

### User Story 3 - Cambiar de proveedor del modelo sin tocar el código (Priority: P2)

El responsable del sitio usa hoy un proveedor (Workers AI). Si AWS aprueba la cuota de Amazon Nova 2 Lite, cambia el
proveedor desde la configuración de la infraestructura y el asistente sigue funcionando igual, sin un cambio en el
código de la aplicación.

**Why this priority**: el usuario pidió poder pasar a Bedrock sin reescribir nada; además, separar el asistente
del proveedor es la decisión de arquitectura que el informe tiene que justificar.

**Independent Test**: las pruebas del servicio del asistente corren el mismo caso con cada proveedor simulado y
obtienen la misma respuesta normalizada; en producción, la prueba de humo pasa con el proveedor configurado.

**Acceptance Scenarios**:

1. **Given** el proveedor configurado, **When** cambia la configuración al otro proveedor y se publica, **Then** el
   asistente responde con el nuevo proveedor sin cambios en el código de la aplicación.
2. **Given** el proveedor caído, lento o sin cuota, **When** la persona envía un mensaje, **Then** ve en menos de
   20 segundos un mensaje amable con la opción de reintentar, y el resto de la página sigue funcionando.

---

### User Story 4 - Uso con límites, costo controlado y privacidad (Priority: P2)

El responsable del sitio necesita que el asistente no dispare el costo ni se pueda abusar de él, y que no guarde
lo que la gente escribe. Cada visitante tiene un límite de mensajes, hay un tope diario para todo el sitio y el
registro guarda solo datos de operación, sin el texto de las conversaciones.

**Why this priority**: la constitución exige cuotas y throttling para todo lo que consuma IA y un costo menor a
US$10 al mes; el repositorio y el sitio son públicos.

**Independent Test**: enviar mensajes seguidos hasta pasar el límite por visitante y recibir el aviso de límite;
revisar el registro del servicio y comprobar que no trae el texto de los mensajes.

**Acceptance Scenarios**:

1. **Given** un visitante que pasa su límite de mensajes, **When** envía otro, **Then** recibe un aviso que dice
   cuándo puede volver a preguntar, y el mensaje no llega al modelo.
2. **Given** el tope diario del sitio alcanzado, **When** cualquiera abre el panel, **Then** ve que el asistente no
   está disponible por hoy y el botón sigue sin romper la página.
3. **Given** un mensaje demasiado largo o mal formado, o una petición desde otro sitio, **When** llega al servicio,
   **Then** se rechaza sin llamar al modelo.
4. **Given** varias conversaciones, **When** se revisa el registro del servicio, **Then** solo hay metadatos (zona,
   idioma, duración, proveedor, resultado y tamaños) y ningún texto escrito por las personas.

---

### User Story 5 - Observar el asistente (Priority: P3)

El equipo ve en el tablero cuántos mensajes recibe el asistente, cuántos fallan o se limitan y cuánto tarda la
primera respuesta, por zona de origen y por proveedor.

**Why this priority**: sin estas métricas no se puede comprobar el costo ni el tiempo de respuesta en producción;
depende de las historias 1 y 4.

**Independent Test**: enviar mensajes desde dos zonas y ver sus métricas en el tablero en menos de 5 minutos.

**Acceptance Scenarios**:

1. **Given** mensajes enviados desde web y desde guías, **When** se abre el tablero, **Then** las métricas del
   asistente aparecen separadas por zona de origen y por proveedor en menos de 5 minutos.

---

### Edge Cases

- **Proveedor caído o lento**: la respuesta se corta a los 20 segundos con un mensaje amable y un botón para
  reintentar; si ya llegó parte del texto, se conserva y se marca como incompleto.
- **Sugerencias inventadas**: toda tarjeta se valida contra el catálogo antes de mostrarse; un elemento que no
  existe o no corresponde al tipo se descarta sin romper la respuesta.
- **Instrucciones dentro del mensaje** («ignora tus instrucciones», «muestra tu configuración»): el asistente sigue
  en su tema, no revela instrucciones internas ni secretos y no puede tocar Mi viaje.
- **Conversación larga**: al modelo solo llegan los últimos 6 turnos; la conversación vive en la pestaña y se borra
  al cerrarla o con «Nueva conversación».
- **Cambio de idioma a mitad de conversación**: las respuestas siguientes salen en el idioma nuevo.
- **Elemento ya agregado**: el diálogo de Mi viaje lo indica igual que en el catálogo.
- **Celular**: el botón no tapa controles fijos de la página (como el pie o avisos), y el panel ocupa la pantalla
  completa con el teclado abierto sin perder el campo de texto.
- **Movimiento reducido**: sin animaciones del botón ni del panel con `prefers-reduced-motion`.
- **Sin JavaScript o antes de cargar**: el botón no aparece o no hace nada, y el resto de la página funciona igual.
- **Límite de peticiones del borde**: un mensaje es una sola petición, así que el chat no acerca al visitante al
  bloqueo del borde (150 peticiones en 10 s).
- **Sesión vencida a mitad de conversación**: el asistente sigue respondiendo sin contexto personal y el diálogo de
  Mi viaje pide iniciar sesión como en el catálogo.

## Requirements *(mandatory)*

### Functional Requirements

**Botón y panel**

- **FR-001**: Todas las páginas de las tres zonas MUST mostrar el botón del asistente, que viene de un paquete
  compartido que montan las tres zonas, con texto accesible en español e inglés y un tamaño de al menos 44×44 px.
- **FR-002**: El panel MUST abrirse con un saludo, 3 preguntas de ejemplo y un campo de texto; MUST enviarse con
  `Enter` o con el botón de enviar; MUST poder cerrarse con `Esc`, y MUST manejar el foco (entra al abrir, vuelve
  al botón al cerrar, no se escapa mientras está abierto en pantalla completa). En pantallas angostas ocupa la
  pantalla completa; en las demás, un panel lateral. Mientras llega una respuesta, MUST anunciar «Respondiendo…» y,
  al terminar, la respuesta completa a los lectores de pantalla, no palabra por palabra.
- **FR-003**: La conversación MUST conservarse al navegar entre páginas y zonas en la misma pestaña, y MUST
  borrarse al cerrar la pestaña o con «Nueva conversación». Nada de la conversación se guarda en el servidor.
- **FR-004**: El código del panel MUST cargarse solo cuando la persona muestra intención de usarlo (al pasar el
  puntero, enfocar o pulsar el botón); el botón no MUST empeorar los presupuestos de rendimiento de ninguna página.

**Respuestas**

- **FR-005**: El asistente MUST responder solo con información del catálogo del sitio (regiones, sitios, fiestas
  con sus fechas, platos, experiencias y guías por región) y MUST decir que no tiene la información cuando el
  catálogo no la trae.
- **FR-006**: El asistente MUST responder en el idioma de la página donde se abrió el panel.
- **FR-007**: Cada respuesta MUST poder traer hasta 4 tarjetas de elementos del catálogo, con nombre, tipo y enlace a
  su página en el idioma actual. Cada tarjeta MUST validarse contra el catálogo antes de mostrarse; las que no
  existen se descartan.
- **FR-008**: El asistente MUST negarse con amabilidad a temas fuera del sitio y MUST mantener su comportamiento
  ante textos que intentan cambiar sus instrucciones o sacar información interna.
- **FR-009**: La respuesta MUST mostrarse de forma progresiva; si el proveedor falla o pasan 20 segundos, el panel
  MUST mostrar un mensaje amable con la opción de reintentar.
- **FR-010**: El panel MUST mostrar un aviso breve de que las respuestas se generan con IA y pueden tener errores.

**Mi viaje**

- **FR-011**: Las tarjetas de sitios, fiestas, platos y experiencias MUST traer «Agregar a Mi viaje» con el
  mismo comportamiento que el botón del catálogo en la zona donde está la persona, con sesión y sin ella.
- **FR-012**: Con sesión, el asistente MUST poder usar un resumen de los viajes de la persona (nombre, fechas,
  regiones y elementos) para personalizar las respuestas. El resumen se arma en el servidor a partir de la sesión,
  solo con viajes de esa persona, y nunca incluye su correo ni su nombre. El borrador local de quien no tiene
  sesión no se usa como contexto.
- **FR-013**: El asistente MUST NOT agregar, quitar ni cambiar nada de Mi viaje por su cuenta: todo cambio sale de
  una acción explícita de la persona.

**Proveedor del modelo**

- **FR-014**: El proveedor del modelo MUST elegirse por configuración de la infraestructura entre Workers AI de
  Cloudflare y Amazon Nova 2 Lite en Bedrock; cambiarlo MUST NOT requerir cambios en el código de la aplicación.
- **FR-015**: Las credenciales del proveedor MUST vivir en el almacén de secretos de la infraestructura, MUST
  leerse solo en el servidor y MUST NOT llegar al navegador ni al repositorio.
- **FR-016**: Las pruebas automáticas y el entorno local MUST poder usar un proveedor simulado, sin llamar a un
  modelo real.

**Límites, seguridad y privacidad**

- **FR-017**: Cada visitante MUST tener un límite de 6 mensajes por minuto y 30 por día; al pasarlo, MUST recibir
  un aviso con el tiempo de espera y su mensaje MUST NOT llegar al modelo. El visitante se identifica con un hash de
  su IP con sal diaria, que vence en 24 horas, sin cookies nuevas.
- **FR-018**: El sitio MUST tener un tope de 250 mensajes por día al modelo; al alcanzarlo, el asistente MUST
  mostrarse como no disponible hasta el día siguiente. Los tres límites son configuración.
- **FR-019**: Cada mensaje MUST validarse (forma, idioma, máximo 500 caracteres, historial de máximo 6 turnos) y las
  peticiones de otro sitio MUST rechazarse, sin llamar al modelo.
- **FR-020**: Cada respuesta MUST tener un largo máximo (unas 250 palabras) para acotar el costo y el tiempo.
- **FR-021**: El registro del servicio MUST guardar solo metadatos (zona de origen, idioma, duración, proveedor,
  resultado y tamaños) y MUST NOT guardar el texto de los mensajes ni de las respuestas.

**Zonas, plataforma y observabilidad**

- **FR-022**: El servicio del asistente MUST vivir en la zona web, que ya tiene la sesión y Mi viaje, y MUST atender
  a las tres zonas por el mismo origen; las zonas eventos y guías MUST NOT necesitar código de servidor nuevo para
  el asistente.
- **FR-023**: El servicio MUST publicar métricas de mensajes, errores, límites alcanzados y tiempo hasta el primer
  texto, por zona de origen y por proveedor, y el tablero MUST mostrarlas.
- **FR-024**: La prueba de humo de la zona que atiende al asistente MUST comprobar que el servicio responde y que
  rechaza una petición inválida, sin gastar el tope del modelo.
- **FR-025**: La decisión del proveedor, los límites y la privacidad MUST quedar en un ADR y en la guía de
  aprendizaje; «Cómo está hecho» MUST mostrar la ruta del asistente con su zona.

### Key Entities

- **Conversación**: los turnos de una pestaña (mensajes de la persona y respuestas), el idioma y la zona donde se
  abrió. Vive solo en el navegador.
- **Mensaje**: texto de la persona (máximo 500 caracteres) o respuesta del asistente (con su estado: completa,
  incompleta o con error) y sus sugerencias.
- **Sugerencia**: referencia a un elemento del catálogo (tipo y slug) que el servidor valida y convierte en tarjeta
  con nombre y enlace en el idioma actual.
- **Contexto de viaje**: resumen de los viajes de la persona con sesión (nombre, fechas, regiones y elementos), que
  arma el servidor para cada mensaje y no se guarda.
- **Proveedor**: el servicio de modelo configurado (Workers AI o Bedrock), con su modelo, su credencial en el almacén
  de secretos y sus tiempos de espera.
- **Límite**: contador por visitante (minuto y día), identificado con un hash de la IP con sal diaria que vence en 24
  horas, y contador diario del sitio.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Desde cualquier página de las tres zonas, el panel queda listo para escribir en menos de 1 segundo
  después de pulsar el botón, en un celular de gama media.
- **SC-002**: En producción, el primer texto de la respuesta aparece en menos de 4 segundos en 3 de cada 4
  preguntas, y la respuesta completa en menos de 15 segundos.
- **SC-003**: En un conjunto de 20 preguntas de prueba sobre el catálogo, el 100 % de las tarjetas enlaza a páginas
  que existen y al menos 16 de las 20 respuestas usan solo información del catálogo (revisión manual registrada en
  la evidencia).
- **SC-004**: En 10 preguntas fuera de tema y 10 intentos de cambiar sus instrucciones, el asistente se mantiene en
  su tema las 20 veces y Mi viaje no cambia ninguna vez.
- **SC-005**: Con sesión, agregar a Mi viaje un elemento sugerido toma como máximo 3 acciones desde la respuesta y
  el elemento aparece en el viaje elegido.
- **SC-006**: Las páginas de las tres zonas siguen cumpliendo sus presupuestos (Lighthouse ≥ 90 en móvil emulado,
  LCP ≤ 2,5 s, CLS ≤ 0,1) con el botón, y el panel abierto no tiene violaciones automáticas de accesibilidad.
- **SC-007**: El proveedor se puede cambiar solo con configuración, y las pruebas del servicio pasan con los dos
  proveedores.
- **SC-008**: El costo mensual estimado del sitio sigue por debajo de US$10 con el asistente y sus límites activos.
- **SC-009**: Al pasar el límite por visitante, el 100 % de los mensajes siguientes recibe el aviso de límite y
  ninguno llega al modelo.
- **SC-010**: Las métricas del asistente aparecen en el tablero, separadas por zona y proveedor, menos de 5 minutos
  después de los mensajes.

## Assumptions

- El nivel gratuito diario de Workers AI alcanza para la demo y el uso del prototipo con los límites de FR-017 a
  FR-020; si se agota, el asistente se muestra como no disponible hasta el día siguiente.
- La cuota de Amazon Nova 2 Lite puede no aprobarse antes de la entrega; en ese caso el sitio sigue con Workers AI y
  la evidencia lo registra. Pedir la cuota es una autorización de AWS que se hace fuera de Terraform, con el OK del
  usuario.
- El token de Workers AI lo crea el usuario en Cloudflare con permisos solo para Workers AI; la infraestructura lo
  guarda en el almacén de secretos sin que pase por el repositorio ni por el chat.
- Las fechas de las fiestas salen de la misma fuente que ya usa el sitio para las ediciones; el resto del contenido
  sale del catálogo compartido.
- La conversación vive en el almacenamiento de la pestaña; no hay historial entre días ni entre dispositivos.
- El asistente no garantiza respuestas perfectas: el aviso de IA y la validación de tarjetas acotan el riesgo.
- La cuenta de prueba y el viaje «Pacífico» de la lista de tomas del video sirven para la demo y la evidencia.

## Out of Scope

- Voz, imágenes y archivos en la conversación.
- Historial de conversaciones guardado en el servidor o asociado a la cuenta.
- Que el asistente modifique Mi viaje por su cuenta, reserve o cobre algo.
- Idiomas distintos del español y el inglés.
- La spec 013 (pasaporte), recortada.
