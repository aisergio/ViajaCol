# Research: Portada personalizada

## D-01. Islas de cliente, no PPR ni página dinámica

- **Decision:** la portada sigue como HTML estático y la parte personal es una isla de cliente que se
  carga después de hidratar, solo para quien tiene sesión o borrador.
- **Rationale:**
  - La portada se sirve hoy con `Cache-Control: s-maxage=31536000` desde CloudFront. Cualquier dato
    personal en el HTML lo vuelve privado y obliga a invocar Lambda (en Ohio) en cada visita.
  - PPR exige activar `cacheComponents` en toda la app. Eso obliga a migrar la configuración de
    segmento de varias rutas (`dynamic = 'force-dynamic'` en «Mi viaje» y en las API; `revalidate` en
    el calendario, spec 005 D-11). Además, la respuesta con huecos dinámicos ya no se puede guardar en
    CloudFront. Es un cambio transversal, con riesgo alto el día de la congelación.
  - El patrón ya existe: el menú de cuenta (spec 006, D-05) lee la cookie indicadora y solo entonces pide
    `/api/cuenta/yo`.
- **Alternatives considered:**
  - PPR con Cache Components: es el «streaming» literal del plan. Se deja para cuando la app migre
    completa a Cache Components (E3, por zona).
  - `force-dynamic`: lo más simple, pero saca de la caché la parte pública. Lo prohíbe la spec.
- **Ajuste respecto al plan:** el plan decía «Cache Components + streaming en `<Suspense>`». Aquí el
  `<Suspense>` vive en el cliente: la estructura llega de la caché y los huecos personales se resuelven
  en el navegador (carga diferida + consultas). El resultado visible es el mismo (estructura primero,
  esqueleto, contenido), sin costo de servidor para los anónimos.

## D-02. La puerta: cookie indicadora o borrador

- **Decision:** un componente de cliente mínimo (`PersonalHome`) decide el modo con
  `useSyncExternalStore`:
  - `session` si existe la cookie `viajacol.con_sesion=1`;
  - `draft` si `localStorage` tiene un borrador con elementos;
  - `none` en los demás casos.

  Con `none` muestra lo que vino en el HTML. Con los otros dos modos carga con `React.lazy` el bloque
  personal, que incluye TanStack Query, el store del borrador y las vistas.
- **Rationale:**
  - El servidor y la hidratación siempre ven `none`, así que no hay diferencias de hidratación.
  - Un visitante anónimo solo paga la puerta (menos de 1 KB): Lighthouse mide justo ese caso.
  - La puerta lee el borrador directamente (`JSON.parse`) para no descargar Zustand si no hace falta.

## D-03. `GET /api/mi-viaje/proximo`: el servidor elige y resume

- **Decision:** la ruta verifica la sesión y usa el caso de uso `nextTripSummary`, que lista los viajes
  del usuario y elige el que empieza antes entre los que no han terminado (`endDate ≥ hoy` en Colombia).
  Responde solo un resumen: identificador, nombre, fechas, viajeros, total de elementos y elementos por
  categoría. También responde cuántos viajes futuros más hay.
- **Rationale:**
  - Minimización de datos: la portada no necesita los elementos, las notas ni el `shareId`.
  - La regla «próximo viaje» queda en el dominio, con pruebas, y no se repite en el cliente.
  - `private, no-store` y 401 con la cookie indicadora borrada, igual que `/api/cuenta/yo`.
- **Alternatives considered:** devolver la lista completa y elegir en el cliente (más datos personales
  por la red, para nada).

## D-04. «Fiestas en tus fechas» en el cliente, con `editionsQuery`

- **Decision:** el ViewModel pide las ediciones con `editionsQuery` (spec 005, misma clave
  `['festival-editions']` que el calendario y la ficha). El modelo `festivalsInDates` cruza las
  ediciones con las fechas del viaje usando `overlapsTrip` y `suggestedTripDay` de la spec 005: la
  primera edición de cada fiesta, en orden de inicio, hasta cuatro.
- **Rationale:**
  - `/api/fiestas` ya está una hora en CloudFront, así que no agrega invocaciones.
  - La regla de cruce es la misma del calendario y del diálogo «Agregar a Mi viaje».
  - Los nombres y lugares de las 24 fiestas los pasa la página estática como propiedad (unos 2 KB sin
    comprimir), así el cliente no descarga el catálogo.
  - Si el viaje empieza después de `coverageEnd`, se dice que aún no hay fechas para ese periodo, en
    lugar de inventar coincidencias por mes.

## D-05. Novedades: store compartido de la última visita

- **Decision:** un store de Zustand (`useNewsSeenStore`) guarda la fecha de la noticia más reciente ya
  vista en `localStorage` (`viajacol:novedades-vistas`) y conserva en memoria la de la visita anterior.
  Las marcas «Nuevo» de cada tarjeta y el aviso de la sección leen ese mismo store.
- **Rationale:**
  - Son varias islas hermanas (una marca por tarjeta y el aviso). Si cada una leyera y escribiera
    `localStorage`, la primera en escribir borraría las marcas de las demás. El store compartido lee una
    vez, escribe una vez y todas ven el mismo valor anterior.
  - La primera visita no marca nada (todo sería nuevo y la marca no diría nada).
  - Las marcas van en posición absoluta sobre la foto: no mueven nada (CLS 0).

## D-06. Ubicación y CLS

- **Decision:** la franja «Para ti» va justo después de la foto principal. El HTML trae las dos
  invitaciones (el estado sin sesión ni borrador) y las tarjetas tienen un alto mínimo, que también
  usan el esqueleto y el contenido.
- **Rationale:**
  - La foto principal sigue siendo el LCP. En el teléfono la franja queda bajo el primer pantallazo.
  - Para la mayoría de las visitas no cambia nada al hidratar. Para las personales, el cambio ocurre
    dentro de una caja de alto reservado.
- **Enlaces con precarga por intención:** los enlaces de la franja usan `IntentLink`, como las tarjetas
  del catálogo (spec 004, D-11).
  - Con `Link` normal, Next.js precarga cada ruta en cuanto su enlace se acerca a la pantalla.
  - La franja enlaza el recomendador, «Mi viaje» y el calendario. Su precarga bajaba en la portada el
    JavaScript de esas páginas, TanStack Query incluido (un trozo de 13 KB con `QueryClient` y
    `editionsQuery`).
  - Con eso, la primera medición local dio 86·90·91 en español y 90·87·87 en inglés, con un TBT de
    340 a 490 ms. Ver la evidencia.

## D-07. Estado

| Estado | Tipo | Dónde vive | Quién lo cambia | Cómo se rastrea |
|---|---|---|---|---|
| Modo de la portada (`session`, `draft`, `none`) | Derivado | Cookie indicadora + `localStorage` | Inicio y cierre de sesión, «Agregar a Mi viaje» | `useSyncExternalStore` en la puerta |
| Próximo viaje | Servidor (remoto) | DynamoDB `trips` → `/api/mi-viaje/proximo` → TanStack Query (`nextTripQuery`) | Server Actions de «Mi viaje» | Clave `['next-trip']`, sin caché de CDN |
| Ediciones de fiestas | Remoto | `/api/fiestas` → TanStack Query (`editionsQuery`) | Tabla de ediciones | Clave `['festival-editions']`, CloudFront 1 h |
| Borrador sin cuenta | Global compartido | Zustand persistente (`viajacol:mi-viaje-borrador`) | «Agregar a Mi viaje» | Redux DevTools |
| Nombre de la persona | Global compartido | `useAccountStore` (lo llena el menú de cuenta) | `/api/cuenta/yo` | Store de la cuenta |
| Última visita a las novedades | Global compartido | Zustand + `localStorage` (`viajacol:novedades-vistas`) | El ViewModel de novedades al montar | Store `useNewsSeenStore` |
| Hoy y cuenta regresiva | Derivado | `useNow` (spec 005) + `countdown()` | El reloj | Determinista |
| Fiestas en tus fechas | Derivado | `festivalsInDates()` | Nadie | Determinista |
