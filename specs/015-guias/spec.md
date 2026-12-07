# Feature Specification: Zona de guías

**Feature Branch**: `015-guias`

**Created**: 2026-12-07

**Status**: Draft

**Input**: User description: "Zona nueva `guias` de los microfrontends que dejó lista la spec 014: la publica
un «equipo nuevo» que se incorpora, con su propia app Next.js (apps/guias), su entrada en el mapa de zonas,
su función con alias y su despliegue y restauración independientes. Contenido decidido por el usuario: una
guía por región (6: andina, caribe, pacífica, orinoquía, amazonía, insular) con introducción, cuándo ir,
cómo llegar y consejos, más lo mejor de la región tomado del catálogo existente (sitios, platos,
experiencias, fiestas) con enlaces a las otras zonas y el botón «Agregar a Mi viaje». Rutas /guias y
/guias/{región} en español e inglés, generadas al compilar. El enlace «Guías» del menú pasa de
«próximamente» a activo. RUM con su propia dimensión de zona `guias`. Lanzamiento en una sola ejecución
(decisión del usuario): Terraform crea la zona y su reparto en CloudFront en un solo apply y luego una
ejecución publica las tres zonas con una sola aprobación. Demo después del lanzamiento: un cambio visible
publicado solo en guías sin que web y eventos cambien de versión, y restauración moviendo el alias en menos
de 1 minuto. Guía de incorporación «agregar una zona» como evidencia de gobernanza. Sin tabla nueva ni API
de datos nueva."

## Clarifications

### Session 2026-12-07

El usuario respondió las cuatro preguntas previas a la spec («1A 2A 3B 4A»). En tres eligió la
recomendación; en el lanzamiento eligió la alternativa de una sola ejecución.

- Q: ¿Qué son las guías? → A: una guía por región (6), con introducción, cuándo ir, cómo llegar y
  consejos, más lo mejor de la región tomado del catálogo (sitios, platos, experiencias y fiestas), con
  enlaces a las fichas de las otras zonas y «Agregar a Mi viaje».
- Q: ¿Cómo se demuestra el despliegue independiente y la restauración? → A: después del lanzamiento se
  publica solo en guías un cambio pequeño y visible; se comprueba que web y eventos conservan su versión y
  luego se restaura guías moviendo su alias. Queda grabable para el video.
- Q: ¿Cómo se lanza la zona en producción? → A: en una sola ejecución: un único cambio de infraestructura
  crea la zona y su reparto en el borde, y una sola ejecución del pipeline, con una aprobación, publica las
  tres zonas. Se acepta que, mientras esa ejecución termina, las rutas de guías lleguen a una función sin
  la aplicación publicada.
- Q: ¿Se acepta el costo de medir guías por separado (de 10 a 15 métricas, unos US$1,50 al mes)? → A: sí;
  guías envía sus métricas con su propia zona, como web y eventos.

Las dos siguientes las dejó el usuario con valor por defecto («para el resto, la opción recomendada»): son la
recomendación aplicada y quedan para su revisión en el PR.

- Q: ¿Qué cambio visible se publica en la demo y en qué versión queda guías al terminar? → A (recomendación
  aplicada): un aviso «Guía destacada» en el índice de guías, que cambia solo contenido de la zona. Se
  publica como versión N+1, se restaura a N moviendo el alias y, al terminar la demo, se vuelve a N+1 con la
  misma operación, para que producción coincida con `main` sin recompilar.
- Q: ¿Qué pasa con el aviso «Guías: próximamente» del pie de página? → A (recomendación aplicada): pasa a
  ser un enlace «Guías» a `/guias` en todas las zonas, igual que el del menú.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Planear un viaje con la guía de una región (Priority: P1)

Una viajera que piensa ir al Pacífico abre «Guías» desde el menú. Ve las seis guías regionales con su foto
y su resumen, y abre la del Pacífico. La guía le cuenta qué hace especial a la región, en qué meses llueve
menos, cómo se llega (por avión, por carretera o por barco) y qué conviene llevar o saber. Al final reúne
lo mejor de la región: sitios, platos, experiencias y fiestas del catálogo, cada uno con su foto, su
resumen y un enlace a su ficha. Lee la guía en español o en inglés.

**Why this priority**: es el contenido que la zona aporta al sitio. Sin guías útiles, la zona nueva solo
demostraría infraestructura.

**Independent Test**: abrir `/ViajaCol/guias`, ver las seis guías, abrir `/ViajaCol/guias/pacifica` y
comprobar sus cuatro secciones y el bloque «Lo mejor de la región»; repetir en `/ViajaCol/en/guias`.

**Acceptance Scenarios**:

1. **Given** cualquier página del sitio, **When** pulsa «Guías» en el menú, **Then** llega a
   `/ViajaCol/guias`, servida por la zona de guías, con las seis guías y «Guías» marcado en el menú.
2. **Given** el índice de guías, **When** abre una región, **Then** ve la introducción, cuándo ir, cómo
   llegar, los consejos y lo mejor de la región, con la misma cabecera y el mismo pie del resto del sitio.
3. **Given** el bloque «Lo mejor de la región», **When** pulsa un sitio, un plato, una experiencia o una
   fiesta, **Then** carga su ficha completa en la zona que la sirve.
4. **Given** que navega en inglés, **When** abre `/en/guias/{región}`, **Then** toda la guía está en inglés
   y el selector de idioma lleva a la misma guía en español.
5. **Given** una región sin fiestas en el catálogo (Insular), **When** abre su guía, **Then** la guía omite
   ese bloque sin dejar un espacio vacío.
6. **Given** una dirección `/guias/{región}` de una región que no existe, **When** la abre, **Then**
   responde 404 con el aspecto del sitio.

---

### User Story 2 - Agregar a «Mi viaje» desde una guía (Priority: P1)

Mientras lee la guía, el viajero pulsa «Agregar a Mi viaje» en un sitio que le gustó. Con sesión, elige
uno de sus viajes en el mismo diálogo que usan las otras zonas; sin sesión, el sitio queda en el borrador
del navegador que muestra «Mi viaje».

**Why this priority**: es el flujo que convierte la lectura en un plan y demuestra que una zona nueva
coopera con el resto por los contratos existentes, sin tocar el servidor de la zona web.

**Independent Test**: con sesión, agregar un sitio desde `/guias/caribe` y verlo en el viaje elegido; sin
sesión, agregarlo y verlo en el borrador de `/mi-viaje`.

**Acceptance Scenarios**:

1. **Given** una sesión, **When** agrega un elemento desde una guía, **Then** el diálogo lista sus viajes
   y, al confirmar, el elemento aparece en el viaje elegido.
2. **Given** que no hay sesión, **When** agrega un elemento desde una guía, **Then** queda en el borrador
   del navegador y `/mi-viaje` lo muestra.
3. **Given** que la sesión venció con el diálogo abierto, **When** confirma, **Then** el elemento va al
   borrador y se le avisa, sin perderlo.

---

### User Story 3 - Un equipo nuevo publica su zona sin tocar las otras (Priority: P1)

El equipo de guías se incorpora al proyecto. Su zona entra a producción en una sola ejecución: la
infraestructura crea su función y su reparto, y el pipeline publica las tres zonas con una aprobación.
Después, el equipo cambia algo visible solo en su aplicación: el pipeline publica solo guías y web y
eventos conservan su versión. Si el cambio sale mal, el operador restaura la versión anterior de guías en
menos de un minuto, sin recompilar y sin afectar a las otras zonas.

**Why this priority**: es la evidencia que pide el plan para la E3: una zona nueva que se despliega y se
restaura sola. Es la razón de ser de los microfrontends.

**Independent Test**: después del lanzamiento, fusionar un cambio solo en la aplicación de guías, comprobar
que el pipeline publica solo guías y que las versiones de web y eventos no cambian; luego restaurar guías y
medir el tiempo.

**Acceptance Scenarios**:

1. **Given** la zona creada en la infraestructura, **When** corre la ejecución de lanzamiento con su única
   aprobación, **Then** las tres zonas quedan publicadas, sus pruebas de humo pasan y el menú de todas
   enlaza a «Guías».
2. **Given** un cambio solo en la aplicación de guías, **When** llega a `main`, **Then** el pipeline
   compila y publica solo guías, y las versiones de web y eventos son las mismas antes y después.
3. **Given** guías en su versión N, **When** el operador pide restaurarla, **Then** en menos de un minuto
   guías sirve la versión anterior y las otras zonas no cambian.
4. **Given** guías recién publicada, **When** corre su prueba de humo, **Then** confirma el commit que
   sirve, sus páginas en los dos idiomas y su cabecera de zona.
5. **Given** la demo terminada con guías restaurada a N, **When** el operador vuelve a N+1 con la misma
   operación de restauración, **Then** guías sirve de nuevo el aviso «Guía destacada», sin recompilar, y
   producción coincide con `main`.

---

### User Story 4 - Incorporar una zona con una entrada en el mapa (Priority: P2)

Una persona del equipo nuevo sigue la guía «agregar una zona». Declara su zona en el mapa de zonas, crea su
aplicación a partir de los paquetes compartidos y, sin editar el código de las zonas existentes, el borde,
los enlaces entre zonas, la precarga, el pipeline, el enrutador local, las métricas y la tabla de rutas de
«Cómo está hecho» la reconocen. Las pruebas del mapa rechazan rutas que se solapen con otra zona.

**Why this priority**: es la gobernanza que evalúa la rúbrica: un proceso repetible para sumar equipos, no
una zona hecha a mano.

**Independent Test**: leer la guía de incorporación y comprobar que cada paso de su lista de verificación
tiene la evidencia de guías; agregar en local una ruta de guías que choque con otra zona y ver fallar las
pruebas del mapa.

**Acceptance Scenarios**:

1. **Given** la guía de incorporación, **When** se revisa, **Then** cubre el mapa, la aplicación, la
   infraestructura, el pipeline, las métricas, las pruebas, el lanzamiento y la restauración, con la
   evidencia de guías en cada paso.
2. **Given** una ruta de guías que se solapa con otra zona, **When** corren las pruebas del mapa, **Then**
   fallan antes de llegar a la infraestructura.
3. **Given** el cambio que incorpora guías, **When** se revisa, **Then** el código de producción de las
   aplicaciones web y eventos no cambia.

---

### User Story 5 - Observar la zona de guías (Priority: P2)

Las métricas reales de las visitas a las guías llegan con la zona `guias`, y el tablero muestra su p75
aparte de web y eventos. Cada respuesta de guías trae su cabecera de zona y sus recursos salen de su propio
prefijo, así que en DevTools se distinguen las tres zonas.

**Why this priority**: sin observar la zona por separado, el equipo nuevo no sabría si su publicación
empeoró la experiencia.

**Independent Test**: visitar una guía en producción, ocultar la pestaña y ver las métricas de `guias` en el
tablero; en DevTools, ver la cabecera de zona y el prefijo de los recursos.

**Acceptance Scenarios**:

1. **Given** una visita a una guía, **When** la pestaña se oculta, **Then** el envío de métricas lleva la
   zona `guias` y el tablero la muestra aparte.
2. **Given** DevTools abierto en una guía, **When** se mira la pestaña Network, **Then** el documento trae
   la cabecera de la zona `guias` y sus scripts salen del prefijo de guías.

---

### User Story 6 - «Cómo está hecho» muestra la tercera zona (Priority: P3)

La página de arquitectura describe las tres zonas detrás del borde y su tabla de rutas incluye las rutas
de guías, tomadas del build de la zona.

**Why this priority**: convierte la incorporación en evidencia visible en el sitio. Depende de las
historias anteriores.

**Independent Test**: abrir `/como-esta-hecho` y ver `/[locale]/guias/[region]` como ruta estática de la
zona `guias`.

**Acceptance Scenarios**:

1. **Given** la página, **When** carga la tabla, **Then** las rutas de guías aparecen con su zona y su
   modo, junto a las de web y eventos.
2. **Given** que la zona de guías no responde, **When** carga la tabla, **Then** muestra las rutas de las
   otras zonas y avisa que faltan las de guías.

---

### Edge Cases

- Una región que no existe responde 404 con el aspecto del sitio; `/ViajaCol/es/guias` redirige a
  `/ViajaCol/guias`, como cualquier ruta con el prefijo redundante.
- Una guía que referencia un elemento del catálogo que no existe, que se retiró o que es de otra región
  hace fallar las pruebas antes de publicar; nunca muestra un enlace roto.
- La guía no muestra fechas exactas de las fiestas: muestra su época típica del catálogo y la ficha de la
  zona de eventos tiene las fechas.
- Si la zona de guías falla, web y eventos siguen funcionando; solo el enlace del menú lleva a una página
  de error.
- Durante la ejecución de lanzamiento, mientras la aplicación de guías no está publicada, sus rutas pueden
  responder un error temporal (riesgo aceptado en la clarificación). Si la publicación de guías falla, web
  y eventos se publican igual y el operador repite la de guías.
- Una pestaña abierta con una versión anterior de guías sigue encontrando sus recursos después de publicar
  o restaurar.
- El buscador funciona en las páginas de guías; un resultado de otra zona carga el documento completo.
- Las reglas de precarga preparan las guías desde otras zonas solo con intención moderada, como cualquier
  página pública.
- Una restauración de guías a la versión del lanzamiento deja la zona con el shell de ese momento; se corrige
  con su siguiente publicación (comportamiento aceptado en la spec 014).

## Requirements *(mandatory)*

### Functional Requirements

**Contenido de las guías**

- **FR-001**: La zona de guías MUST servir un índice en `/ViajaCol/guias` con las seis guías regionales
  (andina, caribe, pacífica, orinoquía, amazonía e insular), cada una con su nombre, su foto y su resumen, y
  una guía por región en `/ViajaCol/guias/{región}`, con las versiones en inglés bajo `/ViajaCol/en/`.
- **FR-002**: Cada guía MUST tener cuatro secciones propias (introducción; cuándo ir, con las temporadas
  secas y de lluvias; cómo llegar, con las entradas principales por aire, tierra o agua; y al menos tres
  consejos prácticos) y un bloque «Lo mejor de la región».
- **FR-003**: «Lo mejor de la región» MUST reunir entre tres y seis sitios, entre uno y tres platos, entre
  una y tres experiencias y hasta tres fiestas de la región, elegidos por el equipo de guías por su
  identificador en el catálogo. Una prueba MUST fallar si una guía referencia un elemento que no existe o
  que pertenece a otra región. Si la región no tiene fiestas, el bloque de fiestas se omite.
- **FR-004**: Los textos propios de las guías MUST pertenecer a la zona de guías y existir en español y en
  inglés. Los nombres, resúmenes y fotos de los elementos del catálogo MUST tomarse del contenido compartido,
  sin copiarlos.
- **FR-005**: Cada elemento de «Lo mejor de la región» MUST enlazar a su ficha, y cada guía MUST enlazar al
  perfil de su región. Como esas páginas son de otras zonas, el enlace MUST cargar el documento completo.
- **FR-006**: Las fiestas de una guía MUST mostrar su época típica del catálogo. La zona de guías MUST NOT
  leer las ediciones de las fiestas (fechas), que son de la zona de eventos.
- **FR-007**: Las páginas de guías MUST generarse al compilar y servirse cacheadas; una región que no existe
  MUST responder 404 con el aspecto del sitio.

**Acciones y sesión**

- **FR-008**: Cada elemento de «Lo mejor de la región» MUST ofrecer «Agregar a Mi viaje» con el mismo
  comportamiento que en las otras zonas: con sesión, el diálogo de viajes por la interfaz de la zona web;
  sin sesión o con la sesión vencida, el borrador del navegador.
- **FR-009**: La zona de guías MUST NOT tener el secreto de la sesión, ni acceso a tablas, ni permisos
  distintos de los de servir sus páginas y escribir sus registros (mínimo privilegio).

**Shell y navegación**

- **FR-010**: El enlace «Guías» del menú MUST pasar de «próximamente» a activo en todas las zonas y quedar
  marcado en las páginas de guías; el aviso «Guías: próximamente» del pie MUST pasar a ser un enlace «Guías»
  a `/guias`.
- **FR-011**: La zona de guías MUST mostrar la misma cabecera, el mismo pie, el tema, el selector de idioma,
  el buscador y el acceso a la cuenta que las otras zonas, tomados de los paquetes compartidos.

**Zona y plataforma**

- **FR-012**: La zona MUST agregarse con una entrada en el mapa de zonas (sus páginas, su ruta de operación
  `/api/guias` y su prefijo de recursos) y su propia aplicación. El borde, los enlaces entre zonas, la
  precarga, el pipeline, el enrutador local, las métricas y la tabla de rutas MUST derivarla del mapa, sin
  cambiar el código de producción de las zonas web y eventos.
- **FR-013**: La zona MUST tener su propia función con un alias estable sobre versiones publicadas, sus
  registros, sus alarmas de errores, su cabecera de zona y el commit publicado visible en su ruta de
  operación.

**Lanzamiento y publicación independiente**

- **FR-014**: El lanzamiento MUST hacerse en una sola ejecución: un único cambio de infraestructura crea la
  zona y su reparto en el borde, y una sola ejecución del pipeline, con una aprobación de producción,
  publica guías por primera vez y web y eventos con el menú actualizado.
- **FR-015**: Después del lanzamiento, un cambio solo en la aplicación de guías MUST publicar solo guías, y
  las versiones de web y eventos MUST ser las mismas antes y después.
- **FR-016**: Restaurar guías a cualquier versión ya publicada (la anterior, o volver a una posterior)
  MUST tardar menos de un minuto, sin recompilar y sin cambiar las otras zonas; la ejecución manual del
  pipeline MUST permitir publicar o restaurar guías.
- **FR-017**: La publicación de guías MUST pasar por la aprobación de producción y por su propia prueba de
  humo (commit, páginas en los dos idiomas y cabecera de zona).

**Observabilidad**

- **FR-018**: Las métricas reales MUST aceptar la zona `guias` y el tablero MUST mostrar su p75 aparte;
  un envío con una zona desconocida MUST seguir rechazándose.
- **FR-019**: El CI MUST comprobar los presupuestos de rendimiento y accesibilidad en al menos una página de
  guías.

**Desarrollo, evidencia y gobernanza**

- **FR-020**: El comando de desarrollo de zonas y el enrutador local MUST incluir guías, y las pruebas E2E
  MUST cubrir al menos un recorrido que entre a una guía desde otra zona y salga a una ficha de otra zona,
  con la revisión automática de accesibilidad.
- **FR-021**: «Cómo está hecho» MUST describir las tres zonas y su tabla de rutas MUST incluir las de guías.
- **FR-022**: MUST existir una guía de incorporación «agregar una zona» con los pasos y la lista de
  verificación usados para guías, y los documentos de la spec 014 (ADR, guía de aprendizaje y laboratorio de
  DevTools) MUST mencionar la tercera zona.

### Key Entities

- **Guía regional**: texto propio de la zona de guías para una región: introducción, cuándo ir, cómo llegar
  y consejos, en español y en inglés, más las referencias a lo mejor de la región.
- **Referencia al catálogo**: identificador de un sitio, plato, experiencia o fiesta del contenido
  compartido que una guía destaca. Debe existir y ser de la misma región.
- **Región**: una de las seis regiones del catálogo; su perfil (nombre, foto, resumen, departamentos) sigue
  siendo contenido compartido que la zona web muestra en `/regiones/{región}`.
- **Zona de guías**: tercera aplicación que se compila y se publica por separado, con su entrada en el mapa
  de zonas, su función con alias, sus versiones publicadas y su equipo responsable.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Las 14 páginas de guías (dos índices y doce guías, en español y en inglés) responden 200 en
  producción, y una región inexistente responde 404.
- **SC-002**: El 100 % de los elementos que destacan las guías existe en el catálogo y pertenece a la región
  de la guía.
- **SC-003**: En la publicación de un cambio que solo toca la zona de guías, las versiones de web y eventos
  son las mismas antes y después.
- **SC-004**: Restaurar guías a su versión anterior tarda menos de 1 minuto desde que se pide hasta que la
  zona la sirve, y las otras zonas conservan su versión.
- **SC-005**: Las páginas de guías cumplen los presupuestos de la constitución: puntaje de rendimiento ≥ 90
  en móvil emulado, LCP ≤ 2,5 s, CLS ≤ 0,1 y cero violaciones automáticas de accesibilidad.
- **SC-006**: El tablero muestra las métricas de guías por separado menos de 5 minutos después de las
  visitas.
- **SC-007**: El costo mensual estimado sigue por debajo de US$10 con la tercera zona.
- **SC-008**: Incorporar guías no cambia ninguna línea del código de producción de las aplicaciones web y
  eventos; los cambios van a la aplicación nueva, al mapa de zonas, a los paquetes compartidos, a la
  infraestructura, a las pruebas (incluidas las de web que simulan las zonas) y a la documentación.

## Assumptions

- Los textos propios de las guías los redacta el equipo de guías (en este proyecto, a partir de fuentes
  públicas de turismo y del contenido del catálogo) y se revisan en el PR; no incluyen precios ni horarios
  que caduquen.
- La zona de guías reutiliza el diálogo «Agregar a Mi viaje» y la interfaz de viajes de la zona web que dejó
  lista la spec 014; no hace falta una interfaz nueva.
- El perfil de cada región (`/regiones/{región}`) sigue siendo de la zona web; la guía lo complementa con
  información práctica y lo enlaza.
- El buscador no indexa las guías en esta spec; sigue buscando en el catálogo.
- La aprobación de producción sigue siendo un único entorno: la aprobación de la ejecución de lanzamiento
  cubre las tres zonas.
- El reparto en el borde tiene capacidad para las rutas de la tercera zona (la spec 014 dejó 11 de 25
  comportamientos ocupados).
- Quedan fuera: el asistente con IA (spec 012), el pasaporte (spec 013), guías por tema o itinerarios
  copiables, y la división de otras secciones en zonas propias.
