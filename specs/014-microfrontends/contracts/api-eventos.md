# Contrato: API de la zona eventos

## `GET /ViajaCol/api/fiestas` — contrato `fiestas` v1 (público)

No cambia respecto a la spec 005 (`specs/005-calendario-fiestas/contracts/api.md`): la misma respuesta
(`editionsResponseSchema`), el mismo `Cache-Control: public, max-age=300, s-maxage=3600,
stale-while-revalidate=86400` y 503 `{ "error": "unavailable" }` con `no-store` si la tabla no responde.
Ahora la atiende la Lambda de eventos y el esquema vive en `@viajacol/contracts/fiestas`.

## Rutas de operación (`/ViajaCol/api/eventos/*`)

| Ruta | Respuesta | Caché |
|---|---|---|
| `GET /api/eventos/health` | `{ "status": "ok", "zone": "eventos", "version": "<commit>" }`. Con `POST` y un cuerpo de texto devuelve además `received` (bytes), como `/api/health` de web, para probar el hash del cuerpo en el borde | `no-store` |
| `GET /api/eventos/rutas` | `{ "version": "<commit>", "zone": "eventos", "routes": RouteMode[] }`, la misma forma que `/api/rutas` de web (spec 011) más `zone` | `public, max-age=300, s-maxage=31536000` (cada publicación invalida las rutas de la zona) |
| `POST /api/eventos/rum` | RUM de la zona eventos ([rum.md](./rum.md)) | `no-store` |

`/api/rutas` y `/api/health` de web agregan `"zone": "web"` (campo nuevo opcional: compatible con v1).

## Cabecera de zona

Toda respuesta de la zona eventos lleva `x-viajacol-zone: eventos`, y la de web, `x-viajacol-zone: web`.
Solo el nombre: sin versión ni direcciones internas.
