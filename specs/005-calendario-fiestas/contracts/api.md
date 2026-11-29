# Contratos: Calendario de fiestas

## `GET /ViajaCol/api/fiestas`

Pública y de solo lectura. No recibe parámetros: una consulta con parámetros responde igual.

**200** (`application/json`):

```json
{
  "coverageEnd": "2027-12-31",
  "editions": [
    {
      "festival": "carnaval-de-barranquilla",
      "start": "2027-02-06",
      "end": "2027-02-09",
      "status": "confirmed",
      "source": "https://…",
      "note": null
    }
  ]
}
```

- Las ediciones van ordenadas por `start` y luego por `festival`. `rule` no sale en la respuesta: es
  documentación interna de la semilla.
- Encabezados: `Cache-Control: public, max-age=300, s-maxage=3600, stale-while-revalidate=86400`.
- Una fila que no cumple el esquema se omite y se registra (`console.warn` con el slug); nunca rompe la
  respuesta.

**503** (`application/json`, `Cache-Control: no-store`): `{ "error": "unavailable" }` si la tabla no
responde o falta `EVENTS_TABLE`. Se registra solo `error.name`.

## Páginas

| Ruta | Tipo | Contenido |
|---|---|---|
| `/calendario`, `/en/calendario` | Estática (●) | Encabezado, filtros y el calendario, que carga las ediciones en el cliente |
| `/fiestas/[slug]` y su ventana | Estática (●), sin cambios de render | Agrega la cuenta regresiva de la próxima edición (isla de cliente) |

## Filtros del calendario (URL)

| Parámetro | Valores | Inválido |
|---|---|---|
| `mes` | `1` a `12` | Se ignora |
| `region` | `andina`, `caribe`, `pacifica`, `orinoquia`, `amazonia`, `insular` | Se ignora |
| `unesco` | `true` | Cualquier otro valor equivale a ausente |

## Server Action `agregarAlViaje` (ampliada)

`agregarAlViaje(language, tripId, kind, slug, day?)`: `day` es opcional, entero de 0 a 29 o `null`. El
dominio responde `invalido` si el día no existe en el viaje. Sin `day`, el comportamiento de la spec 007
no cambia.
