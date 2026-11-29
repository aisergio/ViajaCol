# Data Model: Calendario de fiestas

## Edición de fiesta (`FestivalEdition`)

Tabla `viajacol-events`. Clave: `festival` (partición) + `start` (orden).

| Campo | Tipo | Reglas |
|---|---|---|
| `festival` | texto | Slug de una fiesta del catálogo (`packages/content/data/fiestas.json`) |
| `start` | fecha ISO | `AAAA-MM-DD`, fecha local de Colombia |
| `end` | fecha ISO | Igual o posterior a `start`; la edición dura 45 días o menos |
| `status` | `confirmed` \| `estimated` | Research D-10 |
| `source` | URL | `https://`, máximo 500 caracteres |
| `rule` | texto \| ausente | Obligatoria si `status` es `estimated`; ausente si es `confirmed`. Máximo 200 caracteres |
| `note` | `{ es, en }` \| ausente | Textos de 3 a 120 caracteres en los dos idiomas |

Validación: el esquema Zod `festivalEditionSchema` (`apps/web/src/domain/festival-edition.ts`) se usa
en el caso de uso y en la prueba de la semilla; su versión pública (sin la regla) valida la respuesta de la API en el cliente.

## Reglas derivadas (sin estado guardado)

- **Próxima edición de una fiesta:** la de menor `start` cuyo `end` es hoy o posterior.
- **Momento de una edición** respecto de «ahora», en hora de Colombia: `upcoming` (faltan días u horas),
  `ongoing` (entre la medianoche de `start` y la del día siguiente a `end`) o `past`.
- **Cruce con un viaje:** `edición.start ≤ viaje.endDate` y `edición.end ≥ viaje.startDate`.
- **Día sugerido en el viaje:** `max(edición.start, viaje.startDate) − viaje.startDate`, en días desde 0.
- **Cobertura:** el último día del mes de la edición que empieza más tarde. Los meses de la ventana
  posteriores a ese día no tienen datos cargados.

## Relaciones

- `festival` → fiesta del catálogo (spec 004): nombre, región, municipio, foto, época del año y UNESCO
  siguen en el catálogo. La prueba de la semilla falla si un slug no existe o si una fiesta del
  catálogo no tiene edición futura.
- «Mi viaje» (spec 007) no guarda ediciones: guarda la fiesta (`kind: 'fiesta'`, slug) y, ahora, el día
  en que se agregó.

## Ajuste del catálogo

- `festival-del-currulao`: meses `[10, 11, 12]` y época «Finales de octubre o de noviembre, según el
  año», porque la edición de 2026 fue en octubre (research D-10).
