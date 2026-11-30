# Research: Recomendador con clima

## D-01. El clima es de cada lugar, no de cada región

- **Decision:** el clima se pide para cada sitio y experiencia con coordenadas (42 puntos) y el de una
  región sale de sus lugares sugeridos: máxima y mínima promedio; con pronóstico, la probabilidad de
  lluvia más alta («lluvia de hasta…»), y con clima típico, el promedio de días de lluvia. Hasta T040 la
  lluvia salía del primer lugar de la lista, que cambia con el idioma (corregido en T041).
- **Rationale:** en Colombia la temperatura depende sobre todo de la altura. La región Andina va del
  páramo de Monserrate a los valles cálidos de la Tatacoa: un solo punto por región ordenaría mal.
- **Alternatives considered:** un punto por región (6 en una consulta), que fue la idea inicial; se
  descartó por lo anterior.

## D-02. La fecha va en la ruta, no en la consulta

- **Decision:** `GET /api/clima/{desde}/{dias}`.
- **Rationale:** la clave de caché de CloudFront siempre incluye la ruta. Con la fecha en la ruta, cada
  combinación se guarda aparte, sin depender de cómo trata la política de caché las cadenas de consulta.
- **Alternatives considered:** `?desde=&dias=` con la política de caché revisada.

## D-03. Clima típico: un mes por año

- **Decision:** para el clima típico se piden a la API de clima de Open-Meteo (modelo `MRI_AGCM3_2_S`, el
  mismo de la spec 007, D-08) solo los días del mes de inicio en cada uno de los tres años anteriores: tres
  consultas en paralelo para los 42 lugares. Se promedian la máxima, la mínima y los días con 1 mm de
  lluvia o más.
- **Rationale:** pedir tres años completos para 42 lugares devuelve unos 140 000 valores; un mes por año,
  unos 11 000. Cabe en el límite de 3 s por consulta del servicio de la 007.
- **Alternatives considered:** calcular el clima típico en el build (no habría pronóstico ni datos vivos).

## D-04. Pisos térmicos por temperatura media

- **Decision:** cálido si la media de máxima y mínima es de 24 °C o más; templado, de 17 a 24 °C; frío,
  menos de 17 °C.
- **Rationale:** son los pisos térmicos que se enseñan en Colombia, así que las opciones se entienden sin
  explicar números.

## D-05. Cómo se ordena

- **Decision:** cada lugar suma 3 si su clima es el elegido y 1 si es el piso vecino; 2 si su tipo está
  entre los gustos (naturaleza: naturaleza, playa y parque; cultura e historia: historia, cultura,
  ciudad y arqueología; experiencias: las experiencias). Cada región suma sus mejores lugares y 2 por cada
  fiesta en las fechas si eligió «fiestas». Los empates se rompen por el identificador (`key` o `slug`)
  al elegir y por el nombre al mostrar: el resultado es estable y el idioma no cambia qué se sugiere.
  Hasta T040 se rompían por el nombre traducido, así que un empate podía sugerir otro lugar en inglés.
- **Rationale:** es una función pura y corta, fácil de probar y de explicar en el documento.

## D-06. Estado

- **Decision:** las preferencias y el paso actual viven en un `useReducer` del ViewModel (estado local,
  como dice el plan); el clima y las ediciones son estado remoto con TanStack Query (las ediciones con la
  misma clave del calendario, `editionsQuery`). Nada va en la URL.
- **Rationale:** son respuestas de una sesión que no se comparten; la URL de la página queda limpia.

## D-07. Página estática

- **Decision:** `/recomendador` se genera en el build con el catálogo; la fecha de hoy se calcula en el
  navegador al montar.
- **Rationale:** la página no depende de datos que cambien, así que sale de CloudFront y cuida SC-002.

## D-08. Crear un viaje desde las sugerencias

- **Decision:** un formulario con la acción `crearViaje` de la spec 007 y los campos ocultos del viaje
  (nombre con las regiones, fecha de inicio y de fin); el usuario solo pulsa el botón.
- **Rationale:** reutiliza la validación y la redirección que ya existen.

## D-09. «Ideas» en el menú

- **Decision:** el enlace del menú principal dice «Ideas» (también en inglés); la página se llama
  «Recomendador».
- **Rationale:** el menú horizontal aparece desde 1280 px y su contenedor no pasa de 1280 px. Con
  «Recomendador» (119 px) la página se desbordaba 53 px a 1280 y 10 px a 1366, y la prueba E2E del
  encabezado fallaba; «Ideas» mide unos 56 px y deja margen para las fuentes más anchas de Linux en CI.
- **Alternatives considered:** achicar los espacios de todos los enlaces (no alcanzaba) o esconder
  «Guías (próximamente)» en algunos anchos (cambia el anuncio de la E3).
- **CI:** en Linux el texto ocupa unos 30 px más que en Windows, y aun con «Ideas» el encabezado se
  desbordaba 16 px a 1280. Se quitaron los 4 px entre los enlaces del menú horizontal (su relleno `px-2`
  ya los separa 16 px) y el margen `ml-2` del menú: 40 px libres. En Windows quedan 37,5 px de holgura a
  1280 y en Linux, unos 8 (estimados).
