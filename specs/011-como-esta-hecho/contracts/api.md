# Contratos: `GET /api/rutas` y `POST /api/rum`

## `GET /api/rutas`

Modos de renderizado del build que atiende la petición (research D-03).

### 200

```json
{
  "version": "5d62924…",
  "routes": [
    { "route": "/[locale]/calendario", "kind": "page", "mode": "isr", "revalidate": 3600, "prerendered": 2, "firstLoadJs": 775511 },
    { "route": "/[locale]/mi-viaje/[tripId]", "kind": "page", "mode": "dynamic", "revalidate": null, "prerendered": 0, "firstLoadJs": 793070 },
    { "route": "/api/rum", "kind": "handler", "mode": "dynamic", "revalidate": null, "prerendered": 0, "firstLoadJs": null }
  ]
}
```

- Ordenadas por tipo (páginas, interceptadas, manejadores) y por ruta.
- `Cache-Control: public, max-age=300, s-maxage=31536000`: CloudFront la guarda hasta la siguiente
  publicación, que invalida `/ViajaCol*`.

### 503

`{ "error": "unavailable" }` con `Cache-Control: no-store` si no se pueden leer los manifiestos (por
ejemplo, en `next dev`).

## `POST /api/rum`

Métricas de una o varias navegaciones (research D-04 y D-05). El cuerpo es JSON enviado como texto plano.

```json
{
  "v": 1,
  "navs": [
    { "path": "/en/sitios/valle-de-cocora", "type": "navigate", "metrics": { "TTFB": 180, "FCP": 900, "LCP": 1500, "CLS": 0.02, "INP": 120 } }
  ]
}
```

| Respuesta | Cuándo |
|---|---|
| 204 | Aceptado: una línea EMF por navegación |
| 400 | JSON inválido o fuera del esquema (`{ "error": "invalid" }`) |
| 403 | `Sec-Fetch-Site` distinto de `same-origin` (`{ "error": "origin" }`) |
| 413 | Cuerpo de más de 4 KB (`{ "error": "too-large" }`) |
| 429 | La instancia superó 30 navegaciones en el último minuto (`{ "error": "rate" }`) |

Todas las respuestas llevan `Cache-Control: no-store`. Otros métodos responden 405.
