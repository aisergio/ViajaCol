# Quickstart: validar la zona de guías

Guía de validación de la spec 015. Los contratos están en [contracts/](./contracts/) y las reglas del
contenido en [contenido-guias.md](./contracts/contenido-guias.md).

## 1. En local

Requisitos: Node 24, `npm ci` hecho y el archivo `apps/web/.env.local` de las pruebas E2E (los mismos
valores de `ci.yml`).

```powershell
npm run test -w @viajacol/guias          # modelo, contenido, adaptador y contratos
npm run test -w @viajacol/contracts      # mapa de zonas con guías
npm run test:scripts                     # pipeline por zona y enrutador local
npm run build:zones                      # web, eventos y guías
npm run e2e                              # sitio compuesto detrás del enrutador local (puerto 3100)
```

Esperado: todo en verde. Con `node scripts/dev/zones.mjs start --port 3030`:

- `http://localhost:3030/ViajaCol/guias` muestra seis guías y «Guías» marcado en el menú.
- `http://localhost:3030/ViajaCol/guias/pacifica` muestra las cuatro secciones y «Lo mejor de la región»;
  una tarjeta de sitio carga `/sitios/...` de la zona web (documento nuevo, cabecera `x-viajacol-zone: web`).
- `http://localhost:3030/ViajaCol/guias/insular` no tiene bloque de fiestas.
- `http://localhost:3030/ViajaCol/guias/atlantida` responde 404 con el aspecto del sitio.

## 2. En el PR

- CI: calidad (formato, lint, tipos, pruebas con cobertura, scripts), build y E2E con axe, Lighthouse CI con
  `/guias` y `/guias/pacifica`.
- Despliegue (PR): `zonas = ["web","eventos","guias"]` (cambian el shell y el mapa) y los tres paquetes se
  compilan.

## 3. Lanzamiento en una sola ejecución (producción)

1. Con el OK del usuario se fusiona el PR. La ejecución automática de `deploy.yml` compila los tres paquetes y
   queda esperando la aprobación de `production`.
2. Con el OK del usuario, desde `infra/live` (perfil `viajacol`, `AWS_CA_BUNDLE` y `CLOUDFLARE_API_TOKEN`
   de la variable de usuario):

   ```powershell
   ./scripts/infra/tf.ps1 live plan -out=guias.tfplan -target='module.zone[\"guias\"]' -target='aws_lambda_permission.zone_cloudfront_url[\"guias\"]' -target='aws_lambda_permission.zone_cloudfront_invoke[\"guias\"]' -target=aws_cloudfront_distribution.web -target=aws_cloudwatch_dashboard.rum -target=aws_cloudwatch_query_definition.rum_by_route -target=aws_iam_role_policy.deploy_runner
   ./scripts/infra/tf.ps1 live apply guias.tfplan
   ```

   Esperado en el plan: la función, el alias, la URL, el grupo de registros y la alarma de `viajacol-guias`;
   cuatro comportamientos y un origen nuevos en la distribución; el tablero con la tercera zona; la política
   del runner con la función nueva; la consulta guardada del RUM con el grupo de registros nuevo. Nada se
   destruye.
3. Entre el apply y la publicación, `curl -I https://aisergio.dev/ViajaCol/guias` responde 503 «se está
   publicando» (marcador de posición, sin caché).
4. El usuario aprueba la ejecución. Se publican las tres zonas; cada prueba de humo pasa (`smoke.sh guias`
   incluida).
5. Comprobaciones: `/api/health`, `/api/eventos/health` y `/api/guias/health` informan el commit del PR; el
   menú y el pie de las tres zonas enlazan a «Guías»; una visita a una guía deja métricas `Zone=guias` en el
   tablero en menos de 5 minutos (SC-006).

## 4. Demo de despliegue independiente y restauración

1. PR pequeño que agrega el aviso «Guía destacada» en `apps/guias` (solo esa carpeta). En el PR,
   `zonas = ["guias"]`.
2. Se fusiona con el OK del usuario; la ejecución publica solo guías (v2) tras su aprobación. Antes y
   después, `/api/health` y `/api/eventos/health` informan el mismo commit (SC-003).
3. Restaurar: `gh workflow run deploy.yml -f accion=restaurar -f zona=guias` (sin versión → v1). Desde la
   aprobación, medir: alias movido, invalidación terminada y prueba de humo en verde, todo en menos de 1 min
   (SC-004). El aviso desaparece; web y eventos no cambian.
4. Volver: `gh workflow run deploy.yml -f accion=restaurar -f zona=guias -f version=2`. El aviso vuelve y
   producción coincide con `main`.
5. Registrar tiempos, versiones y capturas en `specs/015-guias/evidencia.md`.
