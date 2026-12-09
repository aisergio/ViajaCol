# Contrato: mapa de zonas v1

Archivo: `packages/contracts/zones.json`. Lo leen Terraform (`jsondecode`), Node (scripts) y TypeScript
(`import zones from '@viajacol/contracts/zones.json'`).

```json
{
  "version": 1,
  "basePath": "/ViajaCol",
  "defaultZone": "web",
  "zones": {
    "web": { "owner": "plataforma", "assetPrefix": null, "pages": [], "api": [], "devPort": 3101 },
    "eventos": {
      "owner": "eventos",
      "assetPrefix": "/eventos-static",
      "pages": ["/fiestas", "/calendario"],
      "api": ["/api/fiestas", "/api/eventos"],
      "devPort": 3102
    }
  }
}
```

## Reparto de una ruta (`zoneForPath`)

Entrada: la ruta pública con `basePath` (por ejemplo `/ViajaCol/en/fiestas/carnaval`).

1. Si no empieza por `basePath`, no es del sitio.
2. Se quita `basePath`. Si el resto empieza por el prefijo de recursos de una zona (`/eventos-static/`),
   la ruta es de esa zona.
3. Si el resto es `/en` o empieza por `/en/`, se quita el prefijo de idioma para comparar las páginas
   (las rutas de API nunca llevan idioma).
4. Una ruta `r` de página o de API reclama la ruta si el resto **empieza por** `r` (la misma regla que el
   patrón `r*` de CloudFront: `/fiestasx` también es de eventos y responde su 404).
5. Si ninguna zona la reclama, es de la zona por defecto.

## Patrones de CloudFront (derivados en Terraform, en este orden)

| Para | Patrones | Origen |
|---|---|---|
| Prefijo de recursos `p` | `/ViajaCol{p}/_next/static/*` | Bucket de estáticos, caché inmutable |
| Página `r` | `/ViajaCol{r}*` y `/ViajaCol/en{r}*` | Function URL de la zona |
| API `a` | `/ViajaCol{a}*` | Function URL de la zona |
| El resto | comportamiento por defecto y los tres de la E2 (`_next/static`, `media`, `_next/image`) | Zona web y bucket |

Eventos agrega 7 comportamientos (11 en total, de 25 posibles); la zona de guías llegará a 15.

Todos usan la función `origin-guard` (secreto del Worker), la política de cabeceras de seguridad y la
política de caché dinámica de la E2, que respeta el `Cache-Control` de cada zona.

## Reglas de precarga (`speculationRules(zone)`)

Las reglas incluyen las rutas de página de las **otras** zonas, con y sin `/en` y con `basePath`. Excluyen
`/entrar`, `/salir`, `/cuenta` y `/mi-viaje`, con y sin `/en`.

```json
{
  "prerender": [
    {
      "where": {
        "and": [
          { "or": [{ "href_matches": "/ViajaCol/fiestas*" }, { "href_matches": "/ViajaCol/en/fiestas*" }, "…"] },
          { "not": { "or": [{ "href_matches": "/ViajaCol/entrar*" }, "…"] } }
        ]
      },
      "eagerness": "moderate"
    }
  ]
}
```

En la zona por defecto, «otras zonas» son las rutas de eventos. En eventos son todas las rutas de web: se
expresa como `/ViajaCol/*` menos las rutas propias y las excluidas.

## Pipeline

- **Zonas que publica un cambio** (`changed-zones.mjs`):
  - `apps/<zona>/**` publica esa zona;
  - `packages/**`, `package.json`, `package-lock.json`, `scripts/build/**` (build de las zonas con
    prefijo), `scripts/deploy/**` y `.github/workflows/deploy.yml` publican todas;
  - otros archivos no publican ninguna.
- **Rutas que invalida cada zona**:
  - eventos: sus patrones de página y API, más `/ViajaCol/en/...`;
  - web: `/ViajaCol*`, porque como zona por defecto no se pueden enumerar sus rutas. Eso no cambia la
    versión de las demás zonas.
- **Función**: `viajacol-<zona>`, derivada del secreto `DEPLOY_FUNCTION_NAME` (`viajacol-web`).
