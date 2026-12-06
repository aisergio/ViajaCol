# Evidencia: microfrontends por zonas (spec 014)

Verificación local del 4 de diciembre de 2026 en Windows 11, Node 26, Chrome y AWS de solo lectura. El
corte a producción fue el 5 de diciembre de 2026 (quickstart §5) y el simulacro de restauración, el 6.
Su evidencia está en «Corte en producción», «Criterios medidos en producción» y «Simulacro de
restauración (SC-004)», con horas en UTC.

## Pruebas automáticas

| Qué | Resultado |
|---|---|
| Vitest, zona web (`apps/web`) | 415 pruebas en verde · cobertura 97,6 % de líneas |
| Vitest, zona eventos (`apps/eventos`) | 63 pruebas en verde (adaptador HTTP de viajes, salud, contratos) · cobertura 95,1 % |
| Vitest, `@viajacol/shell` | 154 pruebas en verde (ZoneLink, Speculation Rules, RUM distribuido) · cobertura 97,3 % |
| Vitest, `@viajacol/catalog` | 38 pruebas en verde · cobertura 100 % |
| Vitest, `@viajacol/contracts` | 88 pruebas en verde, incluida la paridad con los scripts · cobertura 99,4 % |
| Vitest, `@viajacol/content` | 38 pruebas en verde |
| `node --test` (pipeline y enrutador) | 19 pruebas en verde (zonas que publica un cambio, CLI, proxy con zonas falsas) |
| TypeScript estricto | Sin errores en las dos zonas |
| ESLint y Prettier | Sin errores |
| Build de producción | Las dos zonas compilan; eventos genera 48 fichas, sus 48 ventanas, el calendario con ISR y su API |
| Playwright + axe sobre el sitio compuesto | Ver «E2E» abajo |

## E2E del sitio compuesto

`npm run e2e` arranca las dos zonas compiladas y el enrutador local (puerto 3100), que reparte con el
mismo mapa que CloudFront. Así, todas las pruebas E2E de la E2 corren contra la composición, más las de
`e2e/zonas.spec.ts`.

Resultado final: **147 de 147 pruebas en verde** en 2,5 minutos.

Las corridas anteriores sirvieron para encontrar y corregir:

- **El `matcher` del proxy de eventos perdió un escape** y excluía todas las páginas: 32 fallas en la primera corrida.
- **La prueba de prefijos de recursos** contaba los scripts del prerender de la otra zona. Ahora lee los
  `<script src>` del documento.
- **La prueba de la lista al mapa** corría axe en el instante en que Next.js todavía no había cambiado el
  `<title>` tras la navegación suave. El SVG del mapa tiene sus propios `<title>`. Ahora espera el título.
- **Las pruebas del mapa** saturaban la máquina cuando corrían varias a la vez junto con las dos zonas.
  Ahora corren en orden en un solo *worker* (`mode: 'default'`).
- **«Cómo está hecho»** sin la API de una zona ya no es un error: muestra las demás zonas y avisa. Se
  agregó el caso y el error se prueba con las dos zonas caídas.

## Infraestructura (`terraform plan` del 4 de diciembre, antes del corte)

| Fase | Resultado |
|---|---|
| Fase 1 (`routed_zones = []`) | 12 para agregar, 8 para cambiar, 0 para destruir: función, alias, URL, registros y alarmas de eventos; permisos de CloudFront; el comportamiento de `/ViajaCol/eventos-static/_next/static/*`; el permiso de la tabla de eventos para el rol de eventos; el runner con las dos funciones; el tablero por zona; las variables de web |
| Fase 2 (reparto activo) | Agrega los 6 comportamientos de ruta de eventos (`/ViajaCol/fiestas*`, `/ViajaCol/en/fiestas*`, `/ViajaCol/calendario*`, `/ViajaCol/en/calendario*`, `/ViajaCol/api/fiestas*`, `/ViajaCol/api/eventos*`) y quita el permiso transitorio de web sobre la tabla |
| Comportamientos de CloudFront | 11 de 25 (el de por defecto más 10 ordenados) |
| Deriva ajena | El Worker de Cloudflare aparece con cambios solo en atributos calculados y en un bloque `observability` que existe en la cuenta y no en Terraform. El corte usa `-target` para no tocarlo |

## Auditoría de enlaces entre zonas (T022)

- El `Link` que exporta `@viajacol/shell/i18n/navigation` distingue zonas: todos los enlaces de las apps y
  de los paquetes pasan por él o por `IntentLink`, que también distingue zonas.
- El buscador abre un resultado de otra zona como documento (`openDocument`).
- `grep "from 'next/link'"` solo encuentra los 404 globales. El de eventos usa `<a href="/ViajaCol">`
  porque la portada es de web.

## Corte en producción

El corte separó desplegar de liberar. Eventos se publicó sin tráfico, CloudFront le empezó a repartir
rutas después y web se publicó al final. Cada publicación pasó por la aprobación del entorno
`production`, y Terraform aplicó planes guardados con `-target` para no tocar la deriva del Worker.

| Hora (UTC) | Paso | Resultado |
|---|---|---|
| 18:10 | Fase 1 (`routed_zones = []`) | Plan de 12 para agregar y 5 para cambiar. Crea la función de eventos con su rol, alias `live`, URL, registros, 3 alarmas y permisos (CloudFront y la tabla); cambia CloudFront (48 s), el tablero, la consulta guardada, la política del runner y las variables de web. Falló solo el tablero: `flatten` también aplanaba cada serie y CloudWatch rechazó el cuerpo |
| 18:11 | Primera publicación de eventos ([47552252091](https://github.com/aisergio/ViajaCol/actions/runs/47552252091)) | Falló en «Publicar eventos». El runner de CodeBuild corre en Lambda, que no tiene `/dev/fd`, y `publish-zone.sh` usaba sustitución de procesos. Eventos todavía no recibía tráfico |
| 22:02 | Fusión del [PR #43](https://github.com/aisergio/ViajaCol/pull/43) (`54b6a23`) | `publish-zone.sh` y `rollback.sh` guardan la salida en una variable, `runner.test.mjs` impide que vuelva la sustitución de procesos y el tablero usa `concat` |
| 22:02 | Despliegue automático del push ([47574616521](https://github.com/aisergio/ViajaCol/actions/runs/47574616521)) | Cancelado a propósito: habría publicado las dos zonas a la vez |
| 22:23 | Publicar solo eventos ([47574678360](https://github.com/aisergio/ViajaCol/actions/runs/47574678360)) | Versión 1 de `viajacol-eventos`, commit `54b6a23`. La prueba previa al tráfico comprobó ese commit en el alias `live` |
| 22:28 | Fase 2 (reparto activo) | 0 agregados, 2 cambiados y 1 destruido: los 6 comportamientos de eventos en CloudFront (48 s), el tablero por zona y la política transitoria de web sobre la tabla (`web_events`). La política del runner aparecía en el plan porque depende de CloudFront, y al aplicar quedó igual |
| 22:30 | Comprobar eventos | Prueba de humo completa de eventos superada |
| 23:56 | Publicar web ([47577232827](https://github.com/aisergio/ViajaCol/actions/runs/47577232827)) | Versión 19 de `viajacol-web`, commit `54b6a23`. El paquete estaba listo a las 22:31 y la publicación esperó la aprobación hasta las 23:55 |
| 00:00 (6 dic.) | Comprobar web | Prueba de humo completa de web superada |

Las variables nuevas de web que puso la fase 1 quedaron en `$LATEST`. La versión 18 (la E2), que servía
el alias `live`, no cambió hasta que se publicó la 19, porque las versiones de Lambda son inmutables.

### Reparto de CloudFront después de la fase 2

CloudFront evalúa los comportamientos ordenados en orden y gana el primero que coincide.

| # | Patrón | Destino |
|---|---|---|
| 0 | `/ViajaCol/_next/static/*` | Estáticos (S3) |
| 1 | `/ViajaCol/media/*` | Estáticos (S3) |
| 2 | `/ViajaCol/_next/image*` | web |
| 3 | `/ViajaCol/eventos-static/_next/static/*` | Estáticos de eventos (S3) |
| 4 | `/ViajaCol/api/eventos*` | eventos |
| 5 | `/ViajaCol/api/fiestas*` | eventos |
| 6 | `/ViajaCol/calendario*` | eventos |
| 7 | `/ViajaCol/en/calendario*` | eventos |
| 8 | `/ViajaCol/en/fiestas*` | eventos |
| 9 | `/ViajaCol/fiestas*` | eventos |
| Por defecto | Todo lo demás | web |

### Pruebas de humo en producción

- **Eventos** (`EXPECTED_VERSION=54b6a23… bash scripts/deploy/smoke.sh eventos`): versión; páginas ES/EN,
  404 y cabecera de zona; cabeceras de seguridad y POST por el borde; caché y render en el servidor del
  calendario; recursos bajo el prefijo de la zona; rechazos del RUM.
- **Web** (`EXPECTED_VERSION=54b6a23… bash scripts/deploy/smoke.sh web`): versión; portada ES/EN, 404 y
  cabecera de zona; cabeceras de seguridad; POST por el borde y redirección canónica; fotos, buscador y
  vista previa; cuenta; Mi viaje (borrador, viaje privado, enlace compartido e interfaz entre zonas);
  recomendador; portada personalizada (HTML cacheable, precarga entre zonas y API privada); RUM de la
  zona; mapa (póster, lista y GeoJSON).

### Rutas después del corte

| Ruta bajo `/ViajaCol` | Código | `x-viajacol-zone` |
|---|---|---|
| `/` | 308 a `/ViajaCol` (sin barra final) | — |
| `/sitios`, `/en/sitios`, `/mi-viaje`, `/api/health` | 200 | `web` |
| `/calendario`, `/en/calendario`, `/fiestas`, `/en/fiestas`, `/api/fiestas`, `/api/eventos/health` | 200 | `eventos` |

`/api/health` y `/api/eventos/health` informan la misma versión: `54b6a23698b54b0058b3b4385bea9a5a35c5e9fb`.

## Criterios medidos en producción

- **Sin interrupción.** De las 17:30 a las 00:04, CloudFront no tuvo ningún 5xx en ningún intervalo de 15
  minutos, ninguna de las dos funciones tuvo errores y ninguna alarma pasó a `ALARM`. Las 3 de eventos
  pasaron de `INSUFFICIENT_DATA` a `OK` a las 18:11, al crearse. Es una evidencia débil: en esa ventana
  hubo solo 119 peticiones, casi todas de las pruebas de humo y de las comprobaciones.
- **Degradación conocida, sin visitas afectadas.** El permiso de la tabla es del rol, no de la versión.
  Por eso, entre la fase 2 (22:28) y la versión 19 de web (23:56), la versión 18 ya no podía leer la tabla
  de ediciones, y en ese caso su página del viaje compara las fiestas por mes. El registro de web no
  tiene ningún aviso `[fiestas] sin ediciones para el viaje` desde las 22:00: nadie abrió esa página en
  ese rato.
- **SC-003.** La publicación de solo eventos creó la versión 1 de eventos y ninguna de web. Web pasó de
  la versión 18 (`fdee168`, la E2, del 2 de diciembre) a la 19 solo con su propia publicación. Que un
  cambio de eventos publique solo eventos lo cubren las pruebas de `changed-zones.mjs` con `node --test`.
- **SC-004.** Restaurar eventos de la versión 2 a la 1 tardó 22 s desde la aprobación hasta mover el
  alias y 44 s hasta terminar la invalidación de CloudFront, y web conservó su versión. El detalle está en
  «Simulacro de restauración (SC-004)».
- **SC-007.** El rol `viajacol-web-lambda` tiene solo las políticas `account`, `runtime` y `trips`. La de
  la tabla de ediciones (`events`) está solo en `viajacol-eventos-lambda`, y web recibe las fechas por
  `/api/fiestas`.
- **SC-008.** A las 00:06 hubo visitas reales desde un navegador Chromium, sin `navigator.webdriver` ni
  «no rastrear», al calendario y las fiestas de eventos y a sitios de web. Los beacons llegaron al
  registro de cada zona entre las 00:06:26 y las 00:06:36, y a las 00:06:58 CloudWatch ya tenía LCP por
  zona (2 muestras de eventos y 1 de web): menos de 1 minuto. Los 4 gráficos de métricas del tablero
  `viajacol-rum` traen una serie por zona, y la consulta de Logs Insights lee los dos grupos de
  registros.

## Simulacro de restauración (SC-004)

El simulacro tenía que moverse entre dos versiones de la spec 014. Restaurar web a la versión 18 (la E2)
fallaría en las comprobaciones nuevas de la prueba de humo, como la interfaz HTTP de Mi viaje, porque el
trabajo corre la prueba de humo actual después de mover el alias. Por eso usó eventos: primero se publicó
otra vez y después se restauró a la versión anterior. Las horas son del 6 de diciembre.

| Hora (UTC) | Paso | Resultado |
|---|---|---|
| 00:34 | Otra publicación de solo eventos ([47588483186](https://github.com/aisergio/ViajaCol/actions/runs/47588483186)) | Paquete nuevo del mismo commit `54b6a23`. Cada build de Next.js genera otro build ID, así que el código cambia (otro `CodeSha256`) |
| 01:25 | Aprobación y publicación | Versión 2 de eventos a las 01:25:39, con el alias `live` en ella; prueba de humo superada a las 01:26:35 |
| 01:28 | Restaurar eventos sin indicar versión ([47593240189](https://github.com/aisergio/ViajaCol/actions/runs/47593240189)) | `rollback.sh` elige la versión anterior a la actual |
| 01:43:28 | Aprobación: aquí se pide la restauración | — |
| 01:43:43 | El runner de CodeBuild arranca el trabajo | 15 s después de la aprobación |
| 01:43:50 | Alias `live` de eventos: 2 → 1 | 22 s después de la aprobación |
| 01:44:12 | Invalidación de CloudFront terminada | 44 s después de la aprobación |
| 01:44:17 | Prueba de humo de eventos superada | 49 s después de la aprobación |

- **La zona sirve la versión restaurada.** La 1 y la 2 informan el mismo commit, así que
  `/api/eventos/health` no las distingue. El nombre de cada flujo de registro de Lambda sí lleva la
  versión entre corchetes: las 19 invocaciones de eventos desde las 01:43:51 son todas de la versión 1,
  incluidas dos peticiones de prueba a las 01:44:59 y las 01:45:01.
- **La otra zona conserva su versión.** El alias `live` de web estuvo en la versión 19 antes del
  simulacro, después de publicar la 2 de eventos y después de restaurar.
- **Sin recompilar.** Restaurar solo mueve el alias: Lambda guarda el código de cada versión, y los
  estáticos de la versión 1 siguen en S3 porque publicar solo agrega archivos.
- **El runner ya no falla.** El trabajo «Restaurar» corrió por primera vez en el runner de CodeBuild, sin
  el error de `/dev/fd` que el PR #43 corrigió en `rollback.sh`.

Eventos quedó en la versión 1, con el mismo commit que la 2.
