# ADR 0011 — Mapa 3D con póster 2D y descarga a pedido

- **Estado**: aceptado (2026-11-30)
- **Contexto**:
  - la constitución pide que el 3D se cargue diferido, nunca participe en el LCP y siempre tenga
    alternativa 2D (principio IV), y nombra React Three Fiber como la librería del 3D;
  - `/sitios` marca 91 a 95 en Lighthouse móvil en producción: no hay margen para sumarle una librería
    de gráficos;
  - la spec 008 pide un mapa sincronizado con la lista de Sitios, sin llave de API y sin abrir la CSP a
    otros dominios (spec 003).

## Decisión

- **Página propia:** `/mapa`, estática, con el póster 2D y la lista de sitios lado a lado. `/sitios`
  solo gana el enlace «Ver en el mapa» (research D-05).
- **Póster:** SVG en línea, dibujado en el servidor con los 33 departamentos de Natural Earth (dominio
  público). Un script (`scripts/geo/build-map.ts`) los proyecta y simplifica a 22 KB y los guarda en el
  repositorio, junto con el GeoJSON de los 30 sitios.
- **3D a pedido:** «Ver en 3D» monta un componente que se importa con `next/dynamic` (`ssr: false`).
  React Three Fiber y three solo se descargan en ese momento; la escena extruye los mismos contornos,
  dibuja solo cuando algo cambia (`frameloop="demand"`) y limita el DPR a 1,5.
- **Estado:** los filtros son los de Sitios (`?region=&q=`), la selección va en `?sitio=` y la vista
  (2D o 3D) es estado local: un enlace nunca descarga el 3D por su cuenta.
- **Alternativa 2D:** el póster y la lista hacen todo lo del 3D, con teclado. Sin WebGL, o si la
  escena falla, el mapa sigue en 2D con un aviso.

## Consecuencias

- `/sitios` no cambia de peso y `/mapa` carga como cualquier página estática: el LCP es texto.
- El 3D pesa 259 KB con gzip porque React Three Fiber importa three completo para su catálogo de
  elementos. Es el precio de escribir la escena como componentes; se paga solo al pedir el 3D.
- Las pruebas del 3D necesitan WebGL por software (SwiftShader) en los runners sin GPU.
- Natural Earth no exige atribución; igual se cita en el mapa y en Créditos.

## Alternativas descartadas

- **three.js sin React:** unos 50 KB menos, pero eventos y ciclo de dibujo propios.
- **MapLibre GL con OpenStreetMap:** mapa real con zoom, pero teselas en vivo de otro dominio, cambio
  de CSP y unos 280 KB.
- **El mapa dentro de `/sitios`:** arriesga el puntaje de la página más visitada del catálogo.
