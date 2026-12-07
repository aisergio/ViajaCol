# Contrato: zona `guias`

Interfaz pública de la zona de guías (v1). Sigue el contrato de zonas de la spec 014
(`specs/014-microfrontends/contracts/zonas.md`): todo lo que no está aquí es de otra zona.

## Entrada del mapa de zonas

Ver [data-model.md](../data-model.md#zonespec-guias-entrada-del-mapa-de-zonas). Comportamientos de CloudFront
que derivan de ella (4; total 15 de 25):

| Patrón | Destino |
|---|---|
| `/ViajaCol/guias-static/_next/static/*` | Bucket de estáticos (caché inmutable) |
| `/ViajaCol/guias*` | Función `viajacol-guias`, alias `live` |
| `/ViajaCol/en/guias*` | Función `viajacol-guias`, alias `live` |
| `/ViajaCol/api/guias*` | Función `viajacol-guias`, alias `live` |

## Páginas

| Ruta | Respuesta |
|---|---|
| `/ViajaCol/guias`, `/ViajaCol/en/guias` | 200, índice con seis guías. Estática. |
| `/ViajaCol/guias/{región}`, `/ViajaCol/en/guias/{región}` | 200 para `andina`, `caribe`, `pacifica`, `orinoquia`, `amazonia`, `insular`; 404 con el aspecto del sitio para cualquier otra. Estática. |
| `/ViajaCol/es/guias…` | Redirección a la ruta sin prefijo (proxy de idioma). |

Todas las respuestas llevan `x-viajacol-zone: guias`. Sus scripts y estilos salen de
`/ViajaCol/guias-static/_next/static/`.

## Rutas de operación

| Ruta | Método | Respuesta |
|---|---|---|
| `/ViajaCol/api/guias/health` | GET | 200 `{"status":"ok","zone":"guias","version":"<commit>"}`, `no-store`. La usan el Lambda Web Adapter, la prueba de humo y la restauración. |
| `/ViajaCol/api/guias/health` | POST | 200 `{"status":"ok","zone":"guias","received":<bytes>}` (prueba del cuerpo por el borde). |
| `/ViajaCol/api/guias/rutas` | GET | Modos de renderizado del build (manejador del shell, contrato de la spec 011): incluye `/[locale]/guias` y `/[locale]/guias/[region]` como `static`. |
| `/ViajaCol/api/guias/rum` | POST | Contrato RUM v1 (`specs/014-microfrontends/contracts/rum.md`) con `zone: "guias"`: 204 si es válido; 400, 403 u 413 si no. |

## Contratos que consume

| Contrato | Uso |
|---|---|
| `mi-viaje` v1 (zona web) | `GET /api/mi-viaje/viajes` y `POST /api/mi-viaje/viajes/{id}/elementos` desde el diálogo «Agregar a Mi viaje», con la cookie de sesión del mismo sitio. |
| Contenido del catálogo (`@viajacol/content`) | Perfiles de región y tarjetas de las fichas referenciadas (solo lectura, en el build). |
| Mapa de zonas v1 | Enlaces entre zonas, Speculation Rules y RUM. |

La zona no consume `fiestas` v1 ni lee la tabla de ediciones (FR-006).

## Prueba de humo (`smoke.sh guias`)

1. `/api/guias/health` informa el commit esperado y la zona `guias`.
2. Las 14 páginas (`/guias`, `/en/guias` y las seis guías en los dos idiomas) responden 200 con
   `x-viajacol-zone: guias`; `/guias/region-que-no-existe` responde 404.
3. Cabeceras de seguridad en `/guias` y POST íntegro por el borde.
4. El HTML de `/guias/pacifica` carga scripts desde `/ViajaCol/guias-static/_next/static/` (200, caché
   inmutable) y trae las reglas de precarga.
5. `/api/guias/rutas` dice su zona y trae `/[locale]/guias/[region]` como estática.
6. El RUM rechaza envíos inválidos (400), de otro sitio (403) y grandes (413).
7. La Function URL directa responde 403.
