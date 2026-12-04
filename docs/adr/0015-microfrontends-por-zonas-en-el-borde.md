# ADR 0015: Microfrontends por zonas enrutadas en el borde

- **Estado**: aceptado (2026-12-04), spec 014.
- **Contexto**:
  - La Entrega 3 pide evolucionar el front-end hacia microfrontends: justificar el cambio por el
    crecimiento, delimitar dominios, elegir la integración (cliente, servidor o iframe) con su gobernanza
    y demostrar un prototipo.
  - Escenario de crecimiento: un equipo nuevo se encarga de los eventos (fiestas y calendario). Sus fechas
    cambian sin que cambie el resto del sitio, y otro equipo llegará con Guías (spec 015). Con una sola
    app, cada cambio de cualquier equipo se compila, se aprueba y se publica junto con todo lo demás.
  - La Lectura U4 compara las integraciones (Tabla 2) con cinco criterios (§4.3): SEO, madurez del
    equipo, aislamiento, complejidad y rendimiento percibido. Advierte que los microfrontends no reducen
    la complejidad: la redistribuyen.

## Decisión

- **Zonas de Next.js (Multi-Zones), una app por dominio:**
  - `web` es la zona por defecto (portada, contenido, Mi viaje, cuenta, «Cómo está hecho»);
  - `eventos` sirve fiestas, calendario y `/api/fiestas`;
  - cada zona tiene su `assetPrefix` (`/ViajaCol/eventos-static`) y las direcciones públicas no cambian.
- **Integración en el servidor, en el borde:**
  - CloudFront reparte por ruta con patrones de prefijo (`/ViajaCol/fiestas*`, `/ViajaCol/en/fiestas*`,
    `/ViajaCol/api/fiestas*`);
  - ninguna app reenvía a otra;
  - pasar de una zona a otra carga el documento, y las Speculation Rules (intención moderada) lo preparan
    antes del clic.
- **Mapa de zonas como fuente única** (`packages/contracts/zones.json`): lo leen Terraform (orígenes y
  comportamientos), los enlaces (`ZoneLink`), las reglas de precarga, el pipeline (qué publicar e
  invalidar) y el enrutador local. Una prueba verifica que la versión en JavaScript de los scripts y la
  de TypeScript repartan igual.
- **Gobernanza por paquetes y contratos:**
  - `@viajacol/shell` (plataforma) y `@viajacol/catalog` (contenido) se comparten en el build;
  - `@viajacol/contracts` define los contratos v1 en Zod (fiestas, mi-viaje, cuenta, rum);
  - cada zona prueba lo que produce y lo que consume;
  - un cambio compatible entra en v1 y uno incompatible sale como v2 al lado.
- **Una sola sesión, sin compartir secretos:**
  - las cookies de Better Auth (`Path=/ViajaCol`) llegan a todas las zonas;
  - eventos no tiene `AUTH_SECRET`;
  - la cabecera usa `/api/cuenta/yo`, y «Agregar a Mi viaje» usa la interfaz HTTP de web por el puerto
    `AddToTripDialogActions`.
- **Cada zona es dueña de sus datos:** solo el rol de eventos lee la tabla `events`. Web consume el
  contrato público con caché de una hora y respaldo por mes.
- **Despliegue independiente:**
  - una función con alias `live` por zona;
  - `deploy.yml` calcula las zonas que cambiaron y publica una matriz tras una sola aprobación;
  - restaurar una zona es mover su alias.
- **Observabilidad por zona:** la cabecera `x-viajacol-zone`, registros y alarmas por función, y RUM
  distribuido con la dimensión `Zone`.

## Alternativas descartadas

- **Integración en el cliente (module federation o un shell que monta apps):** según la Tabla 2 da la
  mejor experiencia y la mayor independencia, pero también la mayor complejidad. Además pierde el HTML del
  servidor de cada dominio, que es el principio I de la constitución y la base del LCP y el SEO. Se usará
  donde sí aporta: el asistente como web component (spec 012).
- **Iframe:** aislamiento máximo y complejidad baja, pero rompe la accesibilidad (foco, lectores de
  pantalla), el historial, el SEO y el diseño adaptable.
- **Una app anfitriona con `rewrites` hacia las demás** (el ejemplo de Next.js): la zona web sería un punto
  único de falla y de despliegue para todas. El borde ya existe y no tiene lógica de negocio.
- **Variantes de un mismo build:** no hay despliegue independiente real; el código sigue acoplado.

## Consecuencias

- **A favor:**
  - un cambio en eventos se publica y se restaura sin tocar web;
  - las fallas quedan aisladas por zona;
  - los equipos tienen dueños claros de código, datos y contratos;
  - guías se agregará con una entrada en el mapa y una app.
- **En contra, y cómo se mitiga:**
  - Recarga entre zonas: las Speculation Rules la esconden en Chromium; los demás navegadores navegan
    normal.
  - JavaScript del shell repetido en cada zona: cada build trae su copia, cacheada por zona.
  - Diferencias de versión del shell entre zonas: los cambios del shell publican todas las zonas.
  - Más piezas que operar (dos funciones y un pipeline con matriz): se automatizan con el mapa.
- **Costos:**
  - la segunda función entra en el nivel gratuito de Lambda;
  - el RUM pasa de 5 a 10 métricas, justo las 10 gratuitas de CloudWatch. Con guías serán 15 (unos US$1,50
    al mes), dentro de los US$10.
- **Corte sin interrupción (patrón strangler fig):**
  1. se crea la zona con `routed_zones = []`;
  2. se publica eventos;
  3. se activa su reparto;
  4. se publica web sin las rutas que cedió.

  La prueba de humo de una zona sin tráfico comprueba la versión en la función.
- La zona web necesita `FIESTAS_API_URL`. Si la API no responde a tiempo, el viaje compara por mes.
