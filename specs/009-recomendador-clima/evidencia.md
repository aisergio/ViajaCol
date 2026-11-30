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

## Producción (T040, 2026-11-30)

- PR #20 fusionado (`5d62924`). El despliegue #39, aprobado por el responsable, publicó la versión 13
  de la función (antes: 12). La prueba de humo pasó, con el paso 10 del recomendador y sin avisos.

### La API del clima (quickstart §2)

| Petición | Modo | Fechas | Lugares con datos | Caché |
|---|---|---|---|---|
| `/api/clima/2026-12-10/7` | `forecast` | 10 a 15 de dic | 42 de 42 | `max-age=600, s-maxage=3600` |
| `/api/clima/2027-03-02/7` | `typical` | 1 a 31 de mar de 2027 | 42 de 42 | `max-age=3600, s-maxage=86400` |

- El pronóstico llega hasta el día 16 desde hoy, así que el viaje del 10 al 16 de diciembre trae el
  clima del 10 al 15 (caso límite de la spec).
- SC-004: la primera petición es `Miss from cloudfront` y la segunda `Hit from cloudfront`, con `Age`.
  Sale de CloudFront sin invocar la función. Cloudflare no la guarda (`CF-Cache-Status: DYNAMIC`).

### El asistente (quickstart §3)

Chrome de escritorio a 1280 px, sin sesión, con un viaje que empieza el 10 de diciembre (pronóstico):

- «Ideas» en el menú abre `/recomendador`, y el encabezado no se desborda a 1280 px.
- Paso 2: Cálido, 29 lugares; Templado, 9; Frío, 4 (42 en total). El aviso dice «Pronóstico de la
  primera semana del viaje.».
- Con «Cálido», «Naturaleza» y «Una semana» salen 2 regiones (Pacífica e Insular) con su pronóstico, y
  el foco pasa a «Tus sugerencias».
- axe: 0 violaciones en las sugerencias (SC-003).
- «Agregar a Mi viaje» sin sesión muestra «Guardado en tu borrador.», y sin sesión no aparece «Crear
  viaje con estas fechas».
- En inglés: «Recommender», «Step 1 of 4» y las mismas regiones (Pacific e Islands) con los mismos
  lugares.

### Error encontrado

- La línea de lluvia de cada región toma el primer lugar con datos, no la región entera. Los cuatro
  lugares de Insular tienen 49, 55, 90 y 49 % de probabilidad de lluvia:
  - en español, Isla de Providencia va primero y la región dice «lluvia de hasta 55 %»;
  - en inglés, Gorgona Island va primero y dice «up to 90 % chance of rain».
- Corrección (T041): el modelo calcula la lluvia de la región con todos sus lugares (con pronóstico, la
  más alta: 90 % en los dos idiomas; con clima típico, el promedio de días de lluvia) y los empates se
  rompen por el identificador. Dos pruebas nuevas en `recommend.test.ts` fallaban antes del arreglo.
- Verificado en producción: el despliegue #41 publicó la versión 14 (antes: 13) y la prueba de humo
  pasó. Con el mismo viaje, cada región muestra la probabilidad más alta de sus lugares y el mismo valor
  en los dos idiomas: Pacífica 96 % (lugares con 75, 76, 89 y 96 %) e Insular 90 % (45, 56, 56 y 90 %).
  El pronóstico ya se había renovado en la caché, por eso los valores cambian frente a la primera medición.

### Lighthouse móvil en producción (SC-002)

Lighthouse 13.6, `throttlingMethod: devtools`, Chrome local, 2 corridas por página con 15 s de pausa.

| Página | Corridas | LCP | TBT | CLS |
|---|---|---|---|---|
| `/recomendador` | 84 · 88 | 2,23–2,27 s | 357–493 ms | 0 |
| `/en/recomendador` | 87 · 87 | 2,27–2,33 s | 362–371 ms | 0 |

- LCP y CLS cumplen. El puntaje queda por debajo de 90 por el TBT, igual que en el calendario (spec 005).
- Casi todo el TBT es la hidratación:
  - el fragmento principal de JavaScript (React y Next) ejecuta de 0,9 a 1,1 s;
  - el documento tiene una tarea larga de unos 400 ms al cargar.
- Se descargan 240 KB de JavaScript en 18 archivos. La carga RSC en línea pesa 96 KB, como en una ficha
  (93 KB): el catálogo del asistente no la infla.

## Pendiente (T040)

- «Crear viaje con estas fechas» necesita una sesión real: lo prueba el responsable con su cuenta.
- SC-002: aceptar el puntaje de 84 a 88 o trabajar el TBT, junto con el del calendario.
