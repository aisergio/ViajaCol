# Evidencia: zona de guías (spec 015)

Todas las horas son del 7 de diciembre de 2026, en UTC (Colombia es UTC−5). Los commits son `0658149`
(PR #45, la zona) y `98af01f` (PR #49, el aviso «Guía destacada» de la demo).

## Lanzamiento en una sola ejecución (T028–T030)

| Hora (UTC) | Paso | Resultado |
|---|---|---|
| 11:24:58 | Fusión del PR #45 ([47809857740](https://github.com/aisergio/ViajaCol/actions/runs/47809857740)) | `zonas` calcula las tres zonas y compila sus paquetes en paralelo (11:25:13–11:25:59) |
| 11:26:07 | `terraform apply` del plan guardado con `-target` (11 por crear, 3 por cambiar, 0 por destruir), mientras la ejecución espera la aprobación | Crea `viajacol-guias` y a las 11:26:16 cambia CloudFront. Desde que el cambio se propaga, `/guias` responde el 503 «se está publicando» del marcador de posición |
| 11:39:57 | Aprobación de `production` | Una sola aprobación para las tres zonas |
| 11:41:11 | Publicar web y eventos | Web v20 y eventos v3, con sus pruebas de humo superadas |
| 11:40:00–12:11:32 | «Publicar guias» se queda en cola | Sin runner (ver «Incidente» abajo). Se canceló a las 12:11:32 |
| 12:18:15 | Publicar solo guías a mano ([47818670031](https://github.com/aisergio/ViajaCol/actions/runs/47818670031)) | Paquete del mismo commit (12:18:31–12:19:06) |
| 12:43:24 | Segunda aprobación | — |
| 12:43:51 | Guías v1 | Alias `live` en la versión 1; prueba de humo superada a las 12:44:27 |

- **Incidente: la cuota de CodeBuild.** La cuota «Concurrently running builds for ARM Lambda/2GB» de la
  cuenta es 2. CodeBuild arrancó los runners de web y eventos y descartó el webhook del tercer job, que se
  quedó en cola sin runner. Con tres zonas, publicar todas pide tres runners a la vez.
- **Ventana del 503: unos 75 minutos.** Empezó cuando CloudFront propagó el cambio de las 11:26:16 y
  terminó con la versión 1 de guías a las 12:43:51. Con runners suficientes, guías se habría publicado con
  las otras dos zonas hacia las 11:41, y la ventana habría durado unos 15 minutos, casi todos de espera de
  la aprobación. Desde las 11:41, el menú de web y eventos ya mostraba «Guías» y llevaba a ese 503.
- **Corrección.** El primer intento no bastó: `max-parallel: 2` en las matrices de publicar y restaurar
  (PR #53). En la publicación de la spec 012
  ([48189629977](https://github.com/aisergio/ViajaCol/actions/runs/48189629977), aprobada el 9 de
  diciembre a las 00:14:54 UTC, el 8 en Colombia), GitHub avisó a CodeBuild de los tres jobs al crear la
  matriz, aunque solo dejara correr dos. CodeBuild rechazó el de web con un 400, porque con cómputo Lambda
  no deja builds en cola, y GitHub no reenvía una entrega rechazada. Web esperó 1 h 35 min, hasta que se
  reenvió la entrega a mano, y `max-parallel` retuvo a guías, que ya tenía runner: ese runner esperó un
  minuto sin trabajo. La corrección de raíz es el PR #58: un solo job de CodeBuild por ejecución publica
  (o restaura) las zonas una tras otra con `scripts/deploy/deploy-zones.sh`, web primero y cada zona con
  su prueba de humo. Si una zona falla, las demás siguen. Detalles en la actualización del 8 de diciembre
  del ADR 0005. Cada corrección llegó en su propio PR, porque un cambio en `deploy.yml` publica todas las
  zonas.
- **Estado al cerrar el lanzamiento.** Las tres rutas de salud informaron `0658149`, con web v20, eventos
  v3 y guías v1.

## Las 14 páginas en producción (SC-001)

Comprobado a las 21:26 con `curl`: los dos índices y las doce guías (`/guias`, `/en/guias` y las seis
regiones en cada idioma) responden 200 con `x-viajacol-zone: guias`, y `/guias/region-que-no-existe`
responde 404. La prueba de humo de guías comprueba lo mismo en cada publicación y restauración, y la
superaron las cuatro ejecuciones de este documento que publicaron o restauraron guías.

## Demo: publicación independiente y restauración (T031–T033)

El aviso «Guía destacada» del índice (PR #49) cambió solo 8 archivos de `apps/guias`. La demo se grabó en
pantalla para el bloque 6 del video de la E3. Una sonda consultó las tres rutas de salud desde el PC cada
~2 s, de las 21:01:16 a las 21:13:03, y registró cada cambio de versión.

| Hora (UTC) | Paso | Resultado |
|---|---|---|
| 20:39:57 | Fusión del PR #49 ([47914012314](https://github.com/aisergio/ViajaCol/actions/runs/47914012314)) | `zonas` calcula `["guias"]` (20:40:17) y solo compila el paquete de guías (20:40:22–20:40:59) |
| 20:56:12 | Aprobación | — |
| 20:57:20 | Guías v2 (`98af01f`) | Prueba de humo superada; `/guias` muestra el aviso |
| 21:01:37 | Restaurar guías sin versión ([47918114610](https://github.com/aisergio/ViajaCol/actions/runs/47918114610)) | `rollback.sh` elige la versión anterior |
| 21:04:07 | Aprobación: aquí se pide la restauración | — |
| 21:04:26 | El runner de CodeBuild arranca el trabajo | 19 s después de la aprobación |
| 21:04:36 | Alias `live` de guías: 2 → 1 | 29 s |
| 21:04:38,7 | La sonda lee `0658149` en `/api/guias/health` | **32 s** |
| 21:04:58,6 | Invalidación de CloudFront terminada | 52 s |
| 21:05:19 | Prueba de humo superada | 72 s |
| 21:08:04 | Volver con `version=2` ([47919363171](https://github.com/aisergio/ViajaCol/actions/runs/47919363171)) | — |
| 21:12:35 | Aprobación | — |
| 21:12:53 | El runner arranca el trabajo | 18 s |
| 21:13:03 | La sonda lee `98af01f` en `/api/guias/health` | **28 s** |
| 21:13:29 | Prueba de humo superada | 54 s |

- **SC-003.** La ejecución del PR #49 tuvo una sola zona en la matriz. Antes y después de publicar guías
  v2, los alias de web (v20) y eventos (v3) no cambiaron, y `/api/health` y `/api/eventos/health`
  informaron `0658149`.
- **SC-004.** Guías sirvió la versión restaurada 32 s después de la aprobación: la sonda vio el commit
  anterior 2,7 s después de mover el alias, antes de que terminara la invalidación, así que la ruta de
  salud no sale de la caché. Las páginas pueden venir de la caché de CloudFront hasta que termina la
  invalidación, a los 52 s. Las dos marcas quedan por debajo de 1 minuto, y la sonda no registró ningún
  cambio en web ni en eventos.
- **Sin recompilar, en los dos sentidos.** Restaurar solo mueve el alias. Con `version=2`, `rollback.sh`
  lo lleva a una versión posterior que ya estaba publicada, así que la vuelta tampoco compila.
- **El runner pesa más que el alias.** En las dos restauraciones, CodeBuild tardó 18–19 s en arrancar el
  trabajo; mover el alias tomó 5 s según el registro de `rollback.sh`.
- **Estado final.** Web v20 y eventos v3 con `0658149`; guías v2 con `98af01f` y el aviso a la vista.

## Métricas de guías en el tablero (SC-006, T037)

- **Visita controlada.** A las 21:24:07, el navegador integrado (Chromium, sin `navigator.webdriver` ni
  «no rastrear») abrió `/guias/pacifica` y después `/guias`. Los beacons llegaron al registro de guías a
  las 21:24:30 y a las 21:24:35. A las 21:27:07, `get-metric-data` (la misma fuente que los gráficos del
  tablero) ya devolvía 2 muestras de `TTFB` con `Zone=guias` en el minuto 21:24: menos de 3 minutos
  después de la visita.
- **Solo TTFB.** El panel del navegador estaba oculto, así que la página no se pintó y no hubo LCP ni FCP.
  Las otras métricas de guías (LCP, FCP, CLS e INP) ya estaban en `ViajaCol/RUM` por visitas anteriores.
- **El tablero.** Los gráficos de `viajacol-rum` traen una serie por zona, incluida guías:
  `get-dashboard` muestra `guias` en las métricas de sus gráficos.
- **Las recargas de la demo no dejaron beacons** de guías entre las 20:35 y las 21:20. El reportero no
  envía si el navegador pide no ser rastreado (Do Not Track o GPC) o si está automatizado.

## Costo con tres zonas (SC-007)

La estimación está en la sección «Tercera zona» del ADR 0015: unos US$1,80 al mes más. Lo medido el 7 de
diciembre: `ViajaCol/RUM` tiene 14 métricas (5 de guías; eventos todavía no tiene INP) y hay 9 alarmas, 3
por zona, todas en `OK`. Las alarmas siguen dentro de las 10 gratuitas, así que el aumento real es el de
las métricas de guías, como mucho US$1,50 al mes, dentro del tope de US$10.

## Código de web y eventos sin cambios (SC-008, T035)

- `git diff --stat 36b80b8 0658149 -- apps/web/src apps/eventos/src ':(exclude)*.test.*' ':(exclude)*.spec.*'`
  sale vacío: incorporar guías no cambió ninguna línea de producción de web ni de eventos. Sí cambiaron
  las pruebas de web que simulan las zonas.
- El PR #49 cambió solo archivos de `apps/guias`.
- **Mínimo privilegio (FR-006 y FR-009).** `apps/guias/package.json` no depende de `@aws-sdk/*`, el código
  de guías no llama a `/api/fiestas` y `zone_environment` en `infra/live/zones.tf` solo tiene entrada para
  eventos.

## Presupuestos de Lighthouse (SC-005)

Los comprueba la CI sobre el build de producción local, no en producción. El paso «Lighthouse CI» del job
«Build y E2E» audita `/ViajaCol/guias` y `/ViajaCol/guias/pacifica`, entre otras páginas, con la emulación
móvil por defecto. Falla si el rendimiento baja de 0,9 (mediana), la accesibilidad de 0,95, LCP pasa de
2,5 s o CLS de 0,1. Pasó en los PR #45 y #49. Las violaciones automáticas de accesibilidad las cubren
además las pruebas E2E con axe.
