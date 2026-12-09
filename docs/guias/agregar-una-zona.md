# Guía de incorporación: agregar una zona

Cómo un equipo nuevo suma su microfrontend a Viaja Colombia sin tocar el código de las otras zonas. Es el
proceso que siguió el equipo de guías en la spec 015; cada paso enlaza la evidencia de esa zona. La
arquitectura está en el [ADR 0015](../adr/0015-microfrontends-por-zonas-en-el-borde.md) y en la
[guía de aprendizaje](../aprendizaje/microfrontends-por-zonas.md).

## Antes de empezar

- **Qué es una zona.** Una app Next.js propia, con sus rutas, su función Lambda con alias `live`, su
  prefijo de recursos y su equipo. Se compila, se publica y se restaura sola.
- **Qué comparte con las demás.** El shell (cabecera, pie, tema, idioma, buscador, cuenta), el catálogo,
  el diseño y los contratos, como paquetes del monorepo. Un cambio en esos paquetes publica todas las
  zonas.
- **Qué no comparte.** Código de servidor, secretos ni tablas. Si necesita datos de otra zona, los pide por
  un contrato HTTP versionado.

## Pasos

### 1. Declarar la zona en el mapa

Agregar la entrada en [`packages/contracts/zones.json`](../../packages/contracts/zones.json): dueño,
prefijo de recursos (`/<zona>-static`), páginas, la ruta de operación `/api/<zona>` y un puerto local
libre.

```json
"guias": { "owner": "guias", "assetPrefix": "/guias-static", "pages": ["/guias"], "api": ["/api/guias"], "devPort": 3103 }
```

Correr `npm run test -w @viajacol/contracts`: `validateZoneMap` rechaza rutas que se solapen con otra
zona, prefijos o puertos repetidos y zonas que no reclamen `/api/<zona>`.

Con esa entrada, sin editar nada más, ya la siguen el reparto de CloudFront, los enlaces entre zonas, las
Speculation Rules, el pipeline (qué publicar, qué invalidar), el enrutador local, el RUM y la tabla de
rutas de «Cómo está hecho».

### 2. Crear la app

Copiar el esqueleto de [`apps/eventos`](../../apps/eventos) en `apps/<zona>` (así nació
[`apps/guias`](../../apps/guias)) y ajustar:

- `package.json`: nombre `@viajacol/<zona>` (el pipeline lo usa para compilar), el puerto del mapa y
  `"build": "node ../../scripts/build/next-build-zone.mjs <zona>"`. Con el CSS en línea, Turbopack escribe
  las url() de las fuentes sin el prefijo de la zona; ese script las corrige antes del prerender
  ([ADR 0015](../adr/0015-microfrontends-por-zonas-en-el-borde.md), «CSS en línea en las zonas con
  prefijo») y una prueba de `scripts/build` falla si una zona con prefijo compila sin él;
- `next.config.ts`: `ZONE`, `assetPrefix: '/ViajaCol/<zona>-static'` y la cabecera `x-viajacol-zone`;
- `src/proxy.ts`: excluir `<zona>-static` del matcher;
- `src/app/[locale]/layout.tsx`: el shell compartido y, si la zona usa «Agregar a Mi viaje», su
  adaptador del contrato `mi-viaje` v1;
- rutas de operación en `src/app/api/<zona>/`: `health` (estado, zona y commit), `rum` y `rutas`, con los
  manejadores del shell.

Los textos propios de la zona viven en la app (`messages/{es,en}.json`, con una prueba de paridad), no en
el paquete compartido: así cambiarlos solo publica la zona.

### 3. Sumar la app a las herramientas del monorepo

Son las únicas listas escritas a mano:

- `package.json` de la raíz: `build:zones` y `typecheck`;
- `eslint.config.mjs`: `rootDir` de Next.js;
- `scripts/dev/coverage-summary.mjs`;
- `.github/workflows/deploy.yml`: la opción del despliegue manual (GitHub no permite generarla);
- `scripts/deploy/smoke.sh`: la función `smoke_<zona>` con lo que prueba la zona en producción;
- `apps/web/lighthouserc.json`: al menos una página de la zona.

### 4. Pruebas

- Unitarias en la app (cobertura ≥ 80 % en `model/`, `viewmodel/` y adaptadores) y pruebas de contrato en
  `tests/contracts.test.ts`: lo que la zona produce y lo que consume.
- E2E en `apps/web/e2e/<zona>.spec.ts`, contra el sitio compuesto (`npm run build:zones` y `npm run e2e`),
  con axe en cada página nueva.
- Ojo: un archivo en `apps/web/` (incluidas sus E2E) hace que el pipeline publique web. En un PR que solo
  debe publicar tu zona, las pruebas van en tu app.

### 5. Infraestructura

`infra/live/zones.tf` crea por cada zona del mapa el módulo `nextjs-zone` (función, alias, Function URL
con OAC, registros y alarmas), sus permisos, su origen y su comportamiento de recursos. El tablero RUM y
la política del runner de despliegue también iteran el mapa. Para enrutar la zona, agregarla a
`routed_zones` en `infra/live/variables.tf`.

Aplicar con un plan guardado y `-target` (ver el
[quickstart de la 015](../../specs/015-guias/quickstart.md#3-lanzamiento-en-una-sola-ejecución-producción)).

### 6. Lanzamiento

Dos formas, según el riesgo que acepte el equipo:

- **Por fases (strangler fig, la de eventos):** crear la zona sin reparto, publicarla sin tráfico, activar
  el reparto y publicar las demás. Nunca hay una ruta sin servir.
- **En una sola ejecución (la de guías):** fusionar; mientras la ejecución espera la aprobación, aplicar la
  función y el reparto juntos; aprobar y publicar todas las zonas. Mientras termina, las rutas nuevas
  responden el 503 «se está publicando» del marcador de posición. Con guías esa ventana duró unos 75
  minutos: la cuota de CodeBuild de la cuenta es de 2 runners a la vez y el tercer job se quedó sin runner.
  Desde entonces `deploy.yml` publica y restaura con `max-parallel: 2`, y la tercera zona espera a que se
  libere un runner.

### 7. Publicar y restaurar sola

- Un cambio solo en `apps/<zona>` publica solo esa zona; las demás conservan su commit (`/api/health` de
  cada una lo muestra).
- Restaurar: `gh workflow run deploy.yml -f accion=restaurar -f zona=<zona>` (sin versión, la anterior;
  con `-f version=N`, cualquier versión publicada, también una posterior). Mueve el alias, invalida la
  caché de la zona y corre su prueba de humo, sin recompilar.

## Lista de verificación (con la evidencia de guías)

| Paso | Evidencia de guías |
|---|---|
| Entrada en el mapa y pruebas del contrato | `packages/contracts/zones.json`, `zones.test.ts` y `zones-scripts.test.ts` (incluida la guarda del orden de `cdn.tf`, porque `/guias-static` empieza como `/guias`) |
| App con el shell y rutas de operación | `apps/guias` (`/api/guias/health`, `/rum`, `/rutas`) |
| Textos propios bilingües | `apps/guias/messages/` y `apps/guias/src/content/guides.ts` (Zod) |
| Contratos que consume | `apps/guias/tests/contracts.test.ts` (`mi-viaje` v1) |
| Herramientas del monorepo | `package.json`, `eslint.config.mjs`, `coverage-summary.mjs`, `deploy.yml`, `smoke.sh`, `lighthouserc.json` |
| E2E con axe | `apps/web/e2e/guias.spec.ts` |
| Sin cambios en el código de producción de web y eventos (las pruebas sí pueden cambiar) | `specs/015-guias/evidencia.md` (SC-008) |
| Infraestructura y lanzamiento | `specs/015-guias/evidencia.md` (lanzamiento en una sola ejecución) |
| Publicación independiente y restauración | `specs/015-guias/evidencia.md` (aviso «Guía destacada», v2 → v1 → v2) |

## Para una cuarta zona

- Un generador (`npm run create-zone`) que copie el esqueleto y edite las listas del paso 3.
- Mover el adaptador del contrato `mi-viaje` a un paquete si ya lo usan tres zonas; hoy cada zona
  consumidora tiene su copia y su prueba de contrato.
- Revisar el límite de comportamientos de CloudFront: con guías van 15 de 25.
- Con cuatro zonas, una publicación de todas tarda dos tandas de runners. Si eso pesa, pedir más cuota de
  «Concurrently running builds for ARM Lambda/2GB» y subir `max-parallel` en `deploy.yml`.
