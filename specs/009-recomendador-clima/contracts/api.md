# Contrato: `GET /api/clima/{desde}/{dias}`

Clima de los sitios y experiencias con coordenadas, para el recomendador (spec 009).

## Parámetros de la ruta

| Parámetro | Regla | Error |
|---|---|---|
| `desde` | Fecha `YYYY-MM-DD` entre hoy (Colombia) y 366 días después | 400 `{ "error": "desde" }` |
| `dias` | Entero de 1 a 21 | 400 `{ "error": "dias" }` |

## 200

```json
{
  "mode": "forecast",
  "from": "2026-12-05",
  "to": "2026-12-11",
  "places": [{ "key": "sitios/monserrate", "max": 18, "min": 8, "rain": 70, "rainyDays": null }],
  "source": "Open-Meteo (CC BY 4.0)"
}
```

- `mode: "forecast"` si `desde` está a 16 días o menos de hoy; cubre los días del viaje dentro de los
  16 del pronóstico. `Cache-Control: public, max-age=600, s-maxage=3600`.
- `mode: "typical"` en los demás casos: el mes de `desde`, con `rain: null` y `rainyDays`.
  `Cache-Control: public, max-age=3600, s-maxage=86400`.

## 503

`{ "error": "unavailable" }` con `Cache-Control: no-store` si Open-Meteo falla o tarda más de 3 s.
