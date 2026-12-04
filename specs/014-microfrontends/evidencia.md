# Evidencia: microfrontends por zonas (spec 014)

Verificación local del 4 de diciembre de 2026 en Windows 11, Node 26, Chrome y AWS de solo lectura. La
evidencia de producción se agrega después del corte (quickstart §5).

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

## Infraestructura (`terraform plan`, sin aplicar)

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

## Lo que falta verificar en producción

- Corte sin interrupción (quickstart §5) y prueba de humo completa de cada zona.
- SC-003 (publicar solo eventos no cambia la versión de web) y SC-004 (restaurar en menos de 1 minuto).
- SC-008 (series por zona en el tablero en menos de 5 minutos).
