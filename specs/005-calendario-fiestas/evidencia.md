# Evidencia: spec 005 (calendario de fiestas)

La verificación en la dirección pública (T040) está al final.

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

## Verificación en producción (T040, 2026-11-29)

### Publicación

- `tf.ps1 live apply` antes de aprobar: 28 recursos agregados, 2 cambiados y 0 destruidos. La tabla
  `viajacol-events` quedó con las 26 ediciones y la función con `EVENTS_TABLE`.
- PR #17 fusionado (`abe46c3`) y publicado en el despliegue #30, aprobado a las 10:58 (hora de
  Colombia), como versión 11 de la Lambda (antes: 10).
- La prueba de humo pasó sus 10 pasos, incluido el nuevo «calendario: ediciones con caché y páginas»,
  unos 70 s después de la aprobación.

### Recorrido del quickstart §4

En el navegador del PC y con `curl`, el 29 de noviembre hacia las 11:00 (hora de Colombia).

| Paso | Resultado |
|---|---|
| 1. `/calendario` y `/en/calendario` | Doce meses, de noviembre de 2026 a octubre de 2027, con 22 fiestas. Las 17 estimadas lo dicen y cada tarjeta enlaza su fuente. Próxima fiesta: el Festival de Luces, con «Faltan 6 días» («6 days to go» en inglés) |
| 2. Filtros, recarga, otra pestaña y «atrás» | Caribe + UNESCO lleva a `?region=caribe&unesco=true`, con solo el Carnaval de Barranquilla. Igual después de recargar y en una pestaña nueva con esa dirección. «Atrás» volvió a `?region=caribe` (5 fiestas) y luego a la vista completa |
| 3. `/api/fiestas` dos veces (SC-004) | 200 con `Cache-Control: public, max-age=300, s-maxage=3600, stale-while-revalidate=86400`: primero `x-cache: Miss from cloudfront` y después `Hit from cloudfront`. Cloudflare la deja pasar (`CF-Cache-Status: DYNAMIC`) |
| 4. Cuenta regresiva en la ficha | Carnaval de Barranquilla: «Próxima edición: 6 a 9 de feb de 2027 · Faltan 69 días (Hora de Colombia)» |
| 5. «Agregar a Mi viaje» con sesión | Pendiente: lo hace el responsable con su cuenta |
| 6. Lighthouse móvil (SC-002) | Más abajo |

- La API trae las 26 ediciones de las 24 fiestas (5 confirmadas y 21 estimadas), sin el campo `rule`
  (contrato `api.md`), con `coverageEnd` 2027-12-31.
- Noviembre sale con «No hay fiestas este mes»: al 29 ya no queda ninguna, y las ediciones de
  noviembre de 2027 caen fuera de la ventana. El 1 de diciembre la ventana pasa a diciembre–noviembre.

### Criterios de éxito

| Criterio | Resultado |
|---|---|
| SC-002 | **No cumplía** en la versión 11: 64 en español y 82 en inglés (Lighthouse, más abajo). En la versión 12 cumplen el LCP y el CLS, pero la mediana del puntaje queda en 89 y 86 (sección de la corrección) |
| SC-003 | Las 24 fiestas tienen su próxima edición con fuente en la API. En el calendario, las 17 estimadas de la ventana llevan la marca |
| SC-004 | La segunda petición sale de CloudFront (`Hit from cloudfront`) sin invocar la función |
| SC-005 | axe sin violaciones en `/calendario`, `/en/calendario` y una ficha, en las pruebas E2E del CI del PR #17 |
| SC-006 | Por diseño, sin cambiar datos publicados: la ruta lee la tabla en cada petición que le llega, sin caché en memoria, y CloudFront guarda la respuesta hasta una hora. Quien ya la había pedido puede ver la copia anterior hasta 5 minutos más (`max-age=300`) |

### Lighthouse móvil (SC-002)

Versión 11. Lighthouse 13.6 con limitación aplicada (`throttlingMethod: devtools`) y Chrome local, como
en las specs 004 y 006, con 15 s entre corridas.

| Página | Corridas | LCP | TBT | CLS |
|---|---|---|---|---|
| `/calendario` | 63 · 64 · 64 | 5,1–5,5 s | 533–658 ms | 0,001 |
| `/en/calendario` | 82 · 82 · 83 | 2,0–2,3 s | 491–589 ms | 0,001 |
| Lista `/fiestas` | 90 · 88 | 2,4–2,5 s | 238–328 ms | 0 |
| Ficha `/fiestas/carnaval-de-barranquilla` | 95 · 93 | 1,8 s | 231–262 ms | 0 |

- La ficha conserva su resultado con la cuenta regresiva (la de la Feria de Manizales sacó 90 en la
  v7), y la lista queda cerca de `/sitios` en la v10 (mediana 91).
- El calendario no llega a 90. El HTML estático solo trae el esqueleto: el calendario entero es un
  componente de cliente, pide `/api/fiestas` después de hidratar (a los 4,5 s con la limitación) y
  dibuja las 22 tarjetas de una vez.
- En español, el LCP es el texto de «Próxima fiesta», con 4,15 s de retraso de render. En inglés ese
  texto es más corto y el LCP es la introducción, pero el TBT (unos 550 ms) deja el puntaje en 82.
- React (hidratar y dibujar el calendario) suma cerca de 1 s de script en el hilo principal. Las
  listas no tienen este problema: su rejilla se dibuja en el servidor y se hidrata tal cual (spec 004,
  D-06 y D-11).

## Corrección: el calendario se dibuja en el servidor (Phase 8, research D-11)

- La página usa ISR de una hora y sale con `s-maxage=3600`. El HTML ya trae los meses, las 22 tarjetas
  y la próxima fiesta, y TanStack Query arranca con esos datos.
- En el build (sin tabla) el servidor usa la semilla; con `next start` local, sin credenciales de AWS,
  la regeneración cayó a la semilla y lo registró (`CredentialsProviderError`).
- **Hidratación:** en inglés, React fallaba con el error #418. El ICU de Node 26 (78.3) escribe
  «Dec 5 – 7» con espacios finos (U+2009) y Chrome 156 con espacios normales. Con `lib/dates`
  normalizado, `/calendario`, `/en/calendario`, los filtros en la URL y las fichas cargan sin errores
  (Playwright con Chrome, una página nueva por URL).

### Pruebas

| Prueba | Resultado |
|---|---|
| TypeScript, ESLint y Prettier | Sin errores |
| Vitest en `apps/web` | 435 pruebas, cobertura total 95,7 % |
| Playwright + axe (`e2e/calendario.spec.ts`) | 16 pruebas, con 3 nuevas: el HTML del servidor (tarjetas y `s-maxage=3600`), la página sin JavaScript y la API caída |
| Playwright completo | 100 pruebas |
| Build | `/es/calendario` y `/en/calendario` con `revalidate` y `expire` de 3600 s |

### Lighthouse móvil en local

Build de producción con `next start`, misma medición que en producción. En esta máquina la lista
`/fiestas` sacó 84 y 74 (en producción, 90 y 88), así que los números locales salen por debajo de los
públicos.

| Página | Corridas | LCP | TBT |
|---|---|---|---|
| `/calendario` | 93 · 93 | 1,5 s | 301–305 ms |
| `/en/calendario` | 88 · 95 | 1,5–1,7 s | 243–464 ms |

- El LCP pasa a ser la próxima fiesta o la introducción, dibujadas en el HTML; ya no espera a
  `/api/fiestas`, que no se pide mientras los datos tengan menos de una hora.
- El TBT que queda es React hidratando las tarjetas, como en las listas.
- La medición en producción va después de publicar.

## Verificación en producción de la corrección (T040, versión 12)

### Publicación

- PR #18 fusionado (`ac4eddb`) el 29 de noviembre a las 16:16 (hora de Colombia) y publicado en el
  despliegue #32, aprobado a las 16:48, como versión 12 de la Lambda (antes: 11). Sin cambios de
  Terraform.
- La prueba de humo pasó sus 10 pasos, incluido «calendario: ediciones con caché y página dibujada en
  el servidor», 71 s después de la aprobación.

### Recorrido

Playwright con Chrome, pantalla de 412 × 915 y hora de Bogotá, una página nueva por dirección, hacia
las 17:00.

| Dirección | Resultado |
|---|---|
| `/calendario` | 200 con `Cache-Control: s-maxage=3600`. 22 fiestas, la próxima fiesta en el HTML y los meses desde noviembre de 2026 |
| `/en/calendario` | Lo mismo en inglés: 22 festivals, desde November 2026 |
| `/calendario?region=caribe` y `/en/calendario?region=caribe` | 5 fiestas, de febrero a julio de 2027 |
| Clic en «Caribe» desde `/calendario` | La dirección pasa a `?region=caribe` y quedan 5 fiestas |

- Ningún error de hidratación en las cuatro páginas. El único error de consola es el script de
  Cloudflare Web Analytics, que la CSP bloquea (decisión pendiente de la spec 003).
- La lista y las fichas siguen con `s-maxage=31536000` y salen de CloudFront: `expireTime` solo cambia
  las páginas con ISR, y la única es el calendario.

### Lighthouse móvil (SC-002)

Versión 12, con el mismo método que en la versión 11: Lighthouse 13.6, `throttlingMethod: devtools`,
Chrome local y 15 s entre corridas. Son dos tandas, hacia las 17:10 y las 17:35. Dos corridas del
calendario en español fallaron con `NO_NAVSTART` y no cuentan.

| Página | Corridas | Mediana | LCP | TBT | CLS |
|---|---|---|---|---|---|
| `/calendario` | 80 · 89 · 89 · 90 | 89 | 1,7–2,5 s | 303–530 ms | 0 |
| `/en/calendario` | 77 · 81 · 85 · 87 · 88 · 88 | 86 | 1,8–2,4 s | 366–764 ms | 0 |
| Lista `/fiestas` | 91 · 92 | 91,5 | 2,4 s | 202–240 ms | 0 |
| Ficha `/fiestas/carnaval-de-barranquilla` | 86 · 89 · 90 · 94 | 89,5 | 1,8–2,5 s | 243–366 ms | 0 |

- Frente a la versión 11, la mediana del calendario sube de 64 a 89 en español y de 82 a 86 en inglés.
  En español el LCP baja de 5,1–5,5 s a 1,7–2,5 s, porque la próxima fiesta ya viene en el HTML.
- SC-002 se cumple en parte: el LCP y el CLS sí, pero el puntaje no llega a 90 de forma estable. Lo
  frena el TBT, que es React hidratando las 22 tarjetas, los filtros y la cuenta regresiva.
- La lista se mantiene (91 y 92; en la versión 11, 90 y 88).
- La ficha da entre 86 y 94; en la versión 11 fueron 95 y 93, en solo dos corridas. Su caché no cambió
  y el PR #18 solo le toca el formato de las fechas, así que la diferencia cae dentro de la variación
  de la medición.
- Si se retoma el TBT, hay dos caminos:
  - dejar las tarjetas como componentes de servidor y volver islas de cliente solo el botón «Agregar a
    Mi viaje» y la cuenta regresiva;
  - hidratar las tarjetas que están fuera de la pantalla cuando el usuario se acerca a ellas.
