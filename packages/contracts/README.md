# @viajacol/contracts

Contratos entre las zonas de Viaja Colombia (spec 014). Este paquete es lo único que las zonas comparten
en tiempo de ejecución. El shell y el catálogo se comparten en el build. Así se cumple la regla de la
Lectura U4: contratos documentados y versionados.

| Contrato | Archivo | Productor | Consumidores | Dueño |
|---|---|---|---|---|
| Mapa de zonas v1 | `zones.json` y `src/zones.ts` | — (fuente única) | CloudFront (Terraform), enlaces, precarga, pipeline, enrutador local | Plataforma |
| `fiestas` v1 | `src/fiestas.ts` | Zona eventos (`GET /api/fiestas`) | Web (portada personalizada, recomendador, fiestas del viaje) y eventos | Eventos |
| `mi-viaje` v1 | `src/mi-viaje.ts` | Zona web (`/api/mi-viaje/viajes…`) | «Agregar a Mi viaje» en cualquier zona | Mi viaje (web) |
| `cuenta` v1 | `src/cuenta.ts` | Zona web (`GET /api/cuenta/yo`) | Acceso a la cuenta en la cabecera de todas las zonas | Cuenta (web) |
| `rum` v1 | `src/rum.ts` | Navegador | La ruta RUM de cada zona | Plataforma |

## Reglas de versión

- **Cambio compatible:** un campo nuevo y opcional entra en la misma versión. Ejemplo: `zone` en el envío
  de RUM, o `zone` en `/api/health`.
- **Cambio incompatible:** quitar un campo, cambiar su tipo o volver obligatorio uno opcional. Se publica
  como versión nueva (`v2`) en una ruta nueva, al lado de la vigente. La vigente se retira cuando ninguna
  zona la usa.
- Todo cambio en este paquete publica todas las zonas (`scripts/deploy/changed-zones.mjs`) y requiere la
  revisión del dueño del contrato y de cada zona consumidora.

## Pruebas

- `src/*.test.ts`: los esquemas y las funciones del mapa (cobertura ≥ 80 % de `src/`).
- `src/zones-scripts.test.ts`: los scripts de Node (`scripts/lib/zones.mjs`) reparten igual que
  `zones.ts`. El borde, el pipeline y las apps nunca pueden contradecirse.
- `apps/<zona>/tests/contracts.test.ts`: cada zona prueba lo que produce y lo que consume. Si alguien rompe
  un contrato, fallan las pruebas de todas las zonas que lo usan.
