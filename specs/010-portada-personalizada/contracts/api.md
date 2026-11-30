# Contrato: `GET /api/mi-viaje/proximo`

Resumen del próximo viaje de la persona con sesión, para la portada (spec 010).

## Petición

- Sin parámetros. La identidad sale siempre de la cookie de sesión (Better Auth), nunca del navegador.
- El navegador solo la llama si existe la cookie indicadora `viajacol.con_sesion=1`.

## 200

```json
{
  "trip": {
    "tripId": "0b6c4e9e-5d8f-4a51-9a53-3c1f2b7d9e10",
    "name": "Caribe en diciembre",
    "startDate": "2026-12-20",
    "endDate": "2026-12-27",
    "travelers": 2,
    "itemCount": 5,
    "kinds": { "sitio": 2, "fiesta": 1, "plato": 1, "experiencia": 0, "nota": 1 }
  },
  "more": 1
}
```

- `trip: null` si no tiene viajes que terminen hoy o después (fecha de Colombia).
- `Cache-Control: private, no-store`.

## 401

`{ "error": "sin-sesion" }` con `Cache-Control: private, no-store` y `Set-Cookie` que borra
`viajacol.con_sesion` (igual que `/api/cuenta/yo`).

## 503

`{ "error": "no-disponible" }` con `Cache-Control: private, no-store` si falla la configuración o
DynamoDB.
