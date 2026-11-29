# Evidencia: spec 005 (calendario de fiestas)

La verificación en la dirección pública (T040) se agrega después de publicar.

## Fechas de las ediciones (2026-11-29)

- 26 ediciones: las 24 fiestas, más la edición de diciembre de 2027 de la Feria de Cali y del Festival
  de Luces de Villa de Leyva.
- **Confirmadas (5):** Festival de Luces 2026 (Radio Nacional), Feria de Cali 2026 (Alcaldía de Cali),
  Carnaval de Negros y Blancos 2027 (convocatoria de Corpocarnaval), Carnaval de Barranquilla 2027 (El
  Tiempo) y Festival de la Leyenda Vallenata 2027 (La República).
- **Estimadas (21):** cada una con la regla usada y la fuente de la edición anterior o del calendario
  habitual (`infra/live/seeds/festival-editions.json`).
- **Hallazgos:** el Petronio Álvarez de 2026 se suspendió y su edición 30 pasa a 2027; el Currulao de
  2026 se celebró en octubre (el catálogo suma octubre a sus meses); 2027 es el centenario del Carnaval
  de Negros y Blancos.

## Pruebas automáticas

| Prueba | Resultado |
|---|---|
| TypeScript, ESLint y Prettier | Sin errores |
| Vitest en `apps/web` | 424 pruebas, cobertura total 95,6 % (modelo del calendario 98 %, ViewModels del calendario 94 % y de la cuenta regresiva 97 %) |
| Prueba de la semilla | 26 ediciones válidas, todas de fiestas del catálogo, sin duplicados, dentro del rango y en los meses de su fiesta; cada fiesta tiene su próxima edición |
| Playwright + axe (`e2e/calendario.spec.ts`) | 14 pruebas: meses, próxima fiesta y cuenta regresiva con reloj fijo, estimadas y fuentes, inglés, filtros en la URL con recarga y «atrás», combinación sin resultados, valores inválidos, ficha con la próxima edición, borrador sin sesión, error y reintento, 503 sin caché, enlaces, y axe en `/calendario`, `/en/calendario` y una ficha |
| Playwright completo | 98 pruebas |

## Build

- `/[locale]/calendario` es estática (●) en ES y EN; `/api/fiestas` es dinámica (ƒ). Las fichas de
  fiestas siguen estáticas.

## Infraestructura

- `terraform validate`: válido (con los mismos avisos de `hash_key` de las otras tablas).
- `tf.ps1 live plan`: 28 por agregar (la tabla, las 26 filas y el permiso `events`), 2 por cambiar
  (`EVENTS_TABLE` en la función y la diferencia de `observability` del Worker, sin efecto) y 0 por
  destruir.
- Se aplica antes de aprobar el despliegue: la prueba de humo nueva pide `/api/fiestas` con 24
  ediciones o más.
