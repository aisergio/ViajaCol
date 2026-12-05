# Quickstart: validar los microfrontends por zonas (spec 014)

Esta guía prueba las historias de la spec en local y en producción. Los contratos están en
[contracts/](./contracts/) y el modelo, en [data-model.md](./data-model.md).

## 1. En local: el sitio compuesto

Requisitos: Node ≥ 22.13 y `npm ci` en la raíz.

```bash
npm run dev:zones          # web en 3101, eventos en 3102 y el enrutador en 3030
# o, con los builds de producción:
npm run build:zones && npm run start:zones
```

| Paso | Resultado esperado |
|---|---|
| Abrir `http://localhost:3030/ViajaCol` y pulsar «Fiestas» | Carga `/ViajaCol/fiestas`. En DevTools > Network, el documento trae `x-viajacol-zone: eventos` y los scripts salen de `/ViajaCol/eventos-static/_next/static/…` (US1, US5) |
| Volver con «Sitios» | Documento con `x-viajacol-zone: web` y scripts de `/ViajaCol/_next/static/…` |
| En la lista de fiestas, abrir una fiesta | Navegación interna (sin documento nuevo en Network) y la foto en ventana (US1-6) |
| Desde la portada, abrir una fiesta de «Fiestas en tus fechas» o del buscador | Ficha completa de eventos, sin ventana (US1-8) |
| Pasar el puntero 1 s sobre «Fiestas» en Chrome y pulsar | DevTools > Application > Speculative loads muestra la página preparada; aparece al instante (US1-5) |
| Elegir tema oscuro en web y abrir el calendario | Pinta oscuro desde el primer cuadro (US1-7) |
| Sin sesión, «Agregar a Mi viaje» en una fiesta del calendario y luego abrir `/ViajaCol/mi-viaje` | La fiesta aparece en el borrador (US2-2) |
| `curl -s -o /dev/null -w '%{http_code}' -X POST -H 'sec-fetch-site: cross-site' localhost:3030/ViajaCol/api/mi-viaje/viajes/x/elementos` | `403` (US2-4) |

## 2. Pruebas automáticas

```bash
npm run lint && npm run typecheck
npm run test:coverage        # todas las apps y los paquetes; cobertura ≥ 80 % en model/viewmodel/contratos
npm run build:zones
npm run e2e                  # Playwright + axe a través del enrutador (incluye e2e/zonas.spec.ts)
```

`e2e/zonas.spec.ts` comprueba:

- la cabecera de zona de cada sección;
- el prefijo de recursos;
- la navegación web → eventos → web;
- la ausencia de navegación interna entre zonas;
- las reglas de precarga;
- el borrador compartido.

## 3. Infraestructura

```powershell
.\scripts\infra\tf.ps1 live plan    # debe mostrar: módulo eventos, orígenes y comportamientos nuevos, permisos
.\scripts\infra\tf.ps1 live apply   # antes de aprobar el primer despliegue con zonas
```

Comprobaciones después del apply:

- `aws lambda get-alias --function-name viajacol-eventos --name live` existe y apunta a la versión del
  marcador de posición.
- La política del rol de web ya no incluye la tabla `viajacol-events` (US4-1).

## 4. Producción

```bash
curl -sI https://aisergio.dev/ViajaCol/calendario | grep -i x-viajacol-zone     # eventos
curl -sI https://aisergio.dev/ViajaCol/sitios     | grep -i x-viajacol-zone     # web
curl -s  https://aisergio.dev/ViajaCol/api/eventos/health                        # {"zone":"eventos","version":…}
curl -s  https://aisergio.dev/ViajaCol/api/health                                # {"zone":"web","version":…}
```

## 5. Primer corte en producción, sin interrupción (patrón strangler fig)

La primera vez, web publicada sin las rutas de fiestas no puede quedar en línea antes de que eventos
reciba tráfico. Por eso el corte va en este orden:

1. **Fusionar el PR.** La ejecución automática de «Despliegue» quiere publicar web y eventos juntas: se
   cancela antes de aprobarla (`gh run cancel <id>`) o se rechaza la aprobación. Lo mismo con cualquier
   fusión que toque `scripts/deploy/` o `packages/` antes de terminar el corte.
2. **Infraestructura, fase 1** (con `aws login`): crea la zona sin activar su reparto.

   ```powershell
   .\scripts\infra\tf.ps1 live plan '-var=routed_zones=[]' '-target=module.zone' '-target=aws_lambda_permission.zone_cloudfront_url' '-target=aws_lambda_permission.zone_cloudfront_invoke' '-target=aws_iam_role_policy.eventos_events' '-target=aws_iam_role_policy.web_events' '-target=aws_iam_role_policy.deploy_runner' '-target=aws_cloudfront_distribution.web' '-target=aws_cloudwatch_dashboard.rum' '-target=aws_cloudwatch_query_definition.rum_by_route' '-target=module.web.aws_lambda_function.this' '-out=fase1.tfplan'
   .\scripts\infra\tf.ps1 live apply 'fase1.tfplan'
   ```

   Los `-target` evitan tocar una deriva ajena a esta spec: el bloque `observability` del Worker de
   Cloudflare, que existe en la cuenta y no en Terraform. El permiso transitorio de web
   (`aws_iam_role_policy.web_events`) va en la lista porque ahora tiene `count`: Terraform lo mueve a
   `web_events[0]` en el estado y exige incluirlo. Con `routed_zones = []` se conserva.
3. **Publicar solo eventos:** `gh workflow run deploy.yml -f accion=publicar -f zona=eventos` y aprobar.
   La prueba de humo corre en modo «sin tráfico»: comprueba el commit en el alias `live`. Los scripts que
   corren en el runner no usan sustitución de procesos, porque Lambda no tiene `/dev/fd`
   (`scripts/deploy/runner.test.mjs`).
4. **Infraestructura, fase 2:** activa el reparto de eventos y quita el permiso transitorio de web sobre la
   tabla. Es el mismo plan sin `-var=routed_zones=[]` (ahora `count` vale 0 y el permiso se destruye).
5. **Comprobar:** `curl -sI https://aisergio.dev/ViajaCol/calendario | grep -i x-viajacol-zone` dice
   `eventos`, y `EXPECTED_VERSION=<commit> bash scripts/deploy/smoke.sh eventos` pasa completa.
6. **Publicar web:** `gh workflow run deploy.yml -f accion=publicar -f zona=web` y aprobar. Desde aquí cada
   push publica solo las zonas que cambian.

## 6. Despliegue independiente y restauración (US3)

1. Anotar la versión de web: `curl -s …/api/health`.
2. Fusionar un cambio que solo toque `apps/eventos/**`. En Actions > Despliegue, el job `zonas` devuelve
   `["eventos"]`, solo corre «Publicar eventos» y la versión de web no cambia.
3. Restaurar: Actions > Despliegue > «restaurar», zona `eventos`, versión vacía (la anterior). La salida
   dice `Alias live: N → N-1 … en X s`, con X < 60, y `…/api/eventos/health` muestra el commit anterior.
4. Volver a publicar (`publicar`, zona `eventos`) para dejar la última versión.

## 7. Observabilidad (US5)

- Visitar el calendario y una ficha de sitio, y cambiar de pestaña.
- En CloudWatch > Tableros > `viajacol-rum` aparecen series para `Zone=web` y `Zone=eventos` en menos de
  5 minutos.
- La consulta de Logs Insights muestra el p75 por zona y ruta.
