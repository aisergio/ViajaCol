# Evidencia: spec 009 (recomendador con clima)

## Pruebas automáticas (2026-11-30)

| Prueba | Resultado |
|---|---|
| TypeScript y ESLint | Sin errores |
| Vitest en `apps/web` | 477 pruebas en 60 archivos. Las nuevas: servicio del clima (6), ruta `/api/clima` (10), modelo `recommend()` (16) y ViewModel (9) |
| Playwright + axe (`e2e/recomendador.spec.ts`) | 8 pruebas: camino completo desde el menú, validación, fiestas en las fechas, borrador sin cuenta, API del clima caída (SC-005), enlace en «Mi viaje», inglés y axe en los pasos y en las sugerencias (SC-003) |
| Playwright completo | 108 pruebas, incluida la del ancho del encabezado (research D-09) |

- La primera corrida en CI falló solo en la prueba del ancho del encabezado: en Linux se desbordaba 16 px a
  1280. Se corrigió con menos espacio entre los enlaces del menú (research D-09).

## Build

- `/es/recomendador` y `/en/recomendador` son estáticas.
- `/api/clima/[desde]/[dias]` es dinámica: nunca se genera en el build.

## Lighthouse móvil en local

Build de producción con `next start`, Lighthouse 13.6 con limitación aplicada
(`throttlingMethod: devtools`), como en las specs 004 a 007. En esta máquina los puntajes locales salen
por debajo de los públicos (spec 005).

| Página | Corridas | LCP | TBT | CLS |
|---|---|---|---|---|
| `/recomendador` | 91 · 92 | 1,3–1,4 s | 333–357 ms | 0 |
| `/en/recomendador` | 94 · 94 | 1,3 s | 272–298 ms | 0 |

## Prueba de humo

- Paso nuevo 10: las dos páginas responden 200 y `/api/clima/{hoy + 30}/7` responde 200 con el clima
  de los lugares.
- Si Open-Meteo falla, la ruta responde 503 sin caché: es un aviso, no frena el despliegue (FR-011).

## Pendiente (T040)

- Tras publicar:
  - quickstart §2 (pronóstico, clima típico y `Hit from cloudfront`);
  - quickstart §3 (el asistente en producción);
  - Lighthouse público (SC-002).
- «Crear viaje con estas fechas» necesita una sesión real: lo prueba el responsable con su cuenta.
