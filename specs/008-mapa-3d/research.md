# Research: Mapa 3D de sitios

## D-01. React Three Fiber, descargado a pedido

- **Decision:** React Three Fiber 9.8 con three 0.187, sin drei. El componente 3D se importa con
  `next/dynamic` (`ssr: false`) y solo se monta después de pulsar «Ver en 3D».
- **Rationale:** es lo que nombran el plan y la constitución; los eventos de puntero sobre mallas ya
  vienen resueltos y la escena se escribe como componentes. `frameloop="demand"` solo dibuja cuando algo
  cambia, y el DPR queda en 1,5 como máximo.
- **Peso medido:** al pulsar «Ver en 3D» bajan 3 fragmentos, 259 KB con gzip (962 KB sin comprimir).
  React Three Fiber importa three completo para su catálogo de elementos, así que three no se recorta;
  el plan estimaba unos 250 KB y SC-004 quedó en 270 KB.
- **Alternatives considered:** three.js sin React (unos 50 KB menos, pero más código propio para eventos
  y ciclo de dibujo); MapLibre GL inclinado (teselas de otro dominio y cambio de CSP).

## D-02. Natural Earth guardado en el repositorio

- **Decision:** Natural Earth 1:10m, «Admin 1 – States, Provinces» (dominio público). Se descarga una vez
  (`ne_10m_admin_1_states_provinces.geojson`, 40,7 MB) y el script guarda solo Colombia, proyectada y
  simplificada.
- **Rationale:** sin llave de API, sin licencia que cumplir más allá de la cortesía de citarlo, y sin
  peticiones a otros dominios: la CSP de la spec 003 no cambia.
- **Alternatives considered:** OpenStreetMap por OpenFreeMap (ODbL, teselas en vivo de otro dominio);
  solo el contorno del país (sin departamentos ni regiones).

## D-03. Proyección y simplificación propias

- **Decision:** proyección equirectangular con el coseno de la latitud media (4,5° N), ajustada a 1000
  unidades de ancho, y Douglas-Peucker con tolerancia de 0,9 unidades. Se descartan las islas de menos
  de 3 unidades², salvo las del archipiélago de San Andrés.
- **Rationale:** Colombia está cerca del ecuador: entre 4° S y 13° N el coseno cambia menos de 3 %, así
  que la deformación no se nota a esta escala. Con 1000 unidades para unos 1600 km, la tolerancia es de
  menos de un píxel en el póster. No hace falta d3-geo ni TopoJSON.
- **Alternatives considered:** d3-geo con TopoJSON (simplificación topológica sin huecos entre vecinos;
  cuatro dependencias más para un solo script). Los huecos de la simplificación independiente miden
  menos de un píxel y el borde de cada departamento los cubre.

## D-04. Departamentos y regiones

- **Decision:** cada departamento toma la región que le da `regiones.json`. Valle del Cauca, Cauca y
  Nariño, que aparecen en Andina y en Pacífica, van a Pacífica (decisión de la sesión 2026-11-30).
  Natural Earth escribe «Bogota» y «San Andrés y Providencia»: el script los empareja con «Bogotá D. C.» y
  «San Andrés, Providencia y Santa Catalina». Un polígono sin nombre de 19 puntos (fuera de los
  departamentos) se descarta.
- **Rationale:** las regiones naturales no siguen los límites de los departamentos; el catálogo es la
  fuente que ya usan los filtros.

## D-05. `/mapa` y no `/sitios/mapa`

- **Decision:** la página vive en `/mapa`; el menú marca «Sitios» con un alias.
- **Rationale:** la ruta interceptada `(.)sitios/[slug]` (la ventana de la ficha) también calzaría con
  `/sitios/mapa` en una navegación del cliente y abriría una ficha que no existe. El menú no tiene espacio
  para otro enlace (spec 009, D-09).

## D-06. El póster es SVG en línea

- **Decision:** el póster es un `<svg>` en el HTML, dibujado en el servidor. Los marcadores son otra capa
  SVG encima, que el cliente atenúa o resalta.
- **Rationale:** un SVG en línea no compite por el LCP (no es imagen) ni pide otro archivo. Los
  contornos simplificados pesan unos 25 KB sin comprimir.
- **Alternatives considered:** un `<img>` con el SVG en `media/` (otra petición, y la imagen pasa a ser
  el LCP).

## D-07. Selección con reemplazo en el historial

- **Decision:** `?sitio=` reemplaza la entrada del historial; `?region=` agrega una, como en Sitios.
- **Rationale:** recorrer sitios no debería llenar el historial; un filtro sí se deshace con «atrás».

## D-08. WebGL en las pruebas

- **Decision:** las pruebas del 3D lanzan Chromium con `--use-angle=swiftshader` y
  `--enable-unsafe-swiftshader`. La señal de que three llegó es `window.__THREE__`, que three define al
  cargarse.
- **Rationale:** los runners de CI no tienen GPU, y Chrome ya no cae solo a SwiftShader para WebGL.
