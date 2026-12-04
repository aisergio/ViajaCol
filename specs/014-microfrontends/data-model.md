# Data Model: Microfrontends por zonas (spec 014)

La spec no crea tablas. Define el mapa de zonas, cuatro contratos entre zonas y el estado que las zonas
comparten por vivir en el mismo origen.

## 1. Mapa de zonas: `MapaDeZonas` (`packages/contracts/zones.json`, versión 1)

| Campo | Tipo | Regla |
|---|---|---|
| `version` | `1` | Cambia solo con un cambio incompatible (FR-017) |
| `basePath` | `"/ViajaCol"` | Igual para todas las zonas |
| `defaultZone` | nombre de zona | La zona que atiende lo que no reclama ninguna otra (`web`) |
| `zones.owner` (por zona) | texto | Equipo responsable (gobernanza; no es un dato personal) |
| `zones.assetPrefix` (por zona) | `string \| null` | Prefijo de recursos sin `basePath`; `null` para la zona por defecto. Único |
| `zones.pages` (por zona) | `string[]` | Rutas de página sin idioma ni `basePath`; empiezan con `/`, sin `/` final ni comodines |
| `zones.api` (por zona) | `string[]` | Rutas de API sin `basePath` |
| `zones.devPort` (por zona) | número | Puerto de la app en el enrutador local |

**Validaciones** (prueba de `zones.ts`):

- nombres `^[a-z][a-z0-9-]*$`;
- una ruta pertenece a una sola zona;
- la zona por defecto no declara rutas;
- los prefijos y los puertos no se repiten.

**Derivaciones** (ver [contracts/zonas.md](./contracts/zonas.md)):

- `zoneForPath(pathname)`: la zona de una ruta pública;
- los patrones de CloudFront;
- las reglas de precarga;
- las rutas que invalida cada zona;
- las zonas que publica un cambio.

## 2. Zona en ejecución

| Dato | Origen | Uso |
|---|---|---|
| `ZONE` | `env` de `next.config` (en el build) | `ZoneLink`, `SpeculationRules`, cabecera `x-viajacol-zone`, dimensión `Zone` del RUM |
| `APP_VERSION` | Commit del build | `/api/health` (web) y `/api/eventos/health` |
| Versión publicada | Versión de Lambda; la descripción es el commit | Alias `live` y restauración |

## 3. Contratos v1 (`@viajacol/contracts`)

| Contrato | Productor | Consumidores | Esquema |
|---|---|---|---|
| `fiestas` | Zona eventos: `GET /api/fiestas` | Web (servidor: fiestas del viaje; cliente: portada personalizada y recomendador) y eventos (calendario, cuenta regresiva, diálogo) | `editionsResponseSchema`: `{ coverageEnd: fecha \| null, editions: PublicEdition[] (≤ 500) }`, sin cambios desde la spec 005 |
| `mi-viaje` | Zona web: `GET /api/mi-viaje/viajes` y `POST /api/mi-viaje/viajes/{tripId}/elementos` | Diálogo «Agregar a Mi viaje» en cualquier zona | [contracts/api-mi-viaje.md](./contracts/api-mi-viaje.md) |
| `cuenta` | Zona web: `GET /api/cuenta/yo` | Acceso a la cuenta en la cabecera, en todas las zonas | `{ name: string }` o 401 `{ error: 'sin-sesion' }` (spec 006) |
| `rum` | Navegador | Ruta RUM de cada zona | [contracts/rum.md](./contracts/rum.md) |

**`TripSummary`** (v1): `tripId` (id), `name` (1–60), `startDate`, `endDate` (`AAAA-MM-DD`) y `count`
(entero ≥ 0).

**`AgregarElemento`** (v1): `locale` (`es`|`en`), `kind` (`sitio`|`fiesta`|`plato`|`experiencia`), `slug`
(kebab, ≤ 80) y `day` (entero 0–29 o `null`, opcional).

**`BeaconRum`** (v1): `v` (1), `zone` (opcional; una zona del mapa e igual a la que recibe el envío) y `navs` (1–10), según [contracts/rum.md](./contracts/rum.md).

**Errores** (v1): `invalido` (400), `sin-sesion` (401), `origen` (403), `no-encontrado` (404),
`duplicado` · `limite` · `conflicto` (409) y `no-disponible` (503). El adaptador HTTP los traduce a los
mismos `TripActionError` que devuelven las Server Actions, así que el ViewModel no cambia.

**Regla de versión**: un campo nuevo opcional entra en v1. Quitar o cambiar un campo publica v2 en una
ruta nueva y v1 sigue hasta que ninguna zona lo use (aclaración del 4 dic).

## 4. Estado compartido entre zonas (mismo origen, `Path=/ViajaCol`)

| Estado | Dónde vive | Quién lo cambia | Cómo se rastrea |
|---|---|---|---|
| Sesión | Cookies httpOnly de Better Auth (`viajacol.session_*`) | Web (entrar y salir) | `getSessionUser` en las rutas de web |
| Indicador de sesión | Cookie legible `viajacol.con_sesion` | Web | La cabecera de cada zona decide si pedir `/api/cuenta/yo` |
| Tema | `localStorage['viajacol:theme']` + clase en `<html>` | El interruptor de cualquier zona | `ThemeScript` lo aplica antes de pintar |
| Borrador de «Mi viaje» | `localStorage['viajacol:mi-viaje-borrador']` (Zustand persistente) | «Agregar a Mi viaje» de cualquier zona; web lo migra al entrar | Redux DevTools en desarrollo y pruebas del store |
| Idioma | Segmento `/en` de la URL | Selector de idioma | URL |

El borrador es estado global compartido entre dos aplicaciones. Su forma persistida (versión del store
de Zustand) es parte del contrato del paquete `@viajacol/catalog`: si cambia, el paquete sube la versión
del store y migra, y las dos zonas se publican juntas (FR-017a).

## 5. Datos por zona

| Datos | Zona dueña | Acceso de las demás |
|---|---|---|
| `viajacol-events` (ediciones de fiestas) | eventos | Solo la API pública `fiestas` v1 |
| `viajacol-trips`, `viajacol-users` | web | Solo las interfaces `mi-viaje` v1 y `cuenta` v1 |
| Contenido del catálogo (`@viajacol/content`) y fotos (`/ViajaCol/media`) | equipo de contenido (paquete) | Lectura en el build; un cambio publica todas las zonas |
| Mensajes ES/EN (`@viajacol/i18n`) | plataforma (paquete) | Lectura en el build |
