# ADR 0013 — RUM con EMF y modos de renderizado leídos del build

- **Estado**: aceptado (2026-11-30)
- **Contexto**:
  - la spec 011 publica «Cómo está hecho»: la arquitectura, el modo de renderizado de cada ruta y las
    Web Vitals de la visita, con los pasos para verlo en DevTools;
  - el plan pide RUM (`useReportWebVitals` → `/api/rum` → métricas de CloudWatch) sin abuso y dentro del
    presupuesto de US$10 al mes;
  - la tabla de rutas debe salir del build, no de una lista escrita a mano.

## Decisión

- **Métricas por EMF:** `/api/rum` valida el envío (mismo origen, 4 KB, Zod, 30 navegaciones por minuto
  en cada instancia) y escribe una línea JSON con formato EMF por navegación en la salida estándar de la
  función. CloudWatch Logs extrae `LCP`, `INP`, `CLS`, `FCP` y `TTFB` en el namespace `ViajaCol/RUM`.
- **Una sola dimensión** (`Zone=web`): 5 métricas, dentro de las 10 gratuitas. La plantilla de la ruta,
  el idioma y el tipo de navegación van como propiedades de la línea; el p75 por ruta sale de Logs
  Insights (consulta guardada y tablero en `infra/live/rum.tf`).
- **Sin identificadores:** el servidor convierte cada página en la plantilla de ruta del build
  (`/viaje/<id>` → `/[locale]/viaje/[shareId]`) y solo registra la plantilla.
- **Un envío por ocultamiento:** el reporter del layout junta las métricas y las envía con
  `sendBeacon` cuando la pestaña se oculta; respeta Do Not Track y Global Privacy Control.
- **Modos de renderizado en tiempo de ejecución:** `GET /api/rutas` lee `app-path-routes-manifest.json` y
  `prerender-manifest.json` del build que corre (viajan en la salida standalone) y los clasifica en
  estática, ISR o dinámica. CloudFront guarda la respuesta hasta la siguiente publicación.

## Alternativas descartadas

- **`PutMetricData` con el SDK:** un permiso limitado al namespace es claro, pero agrega una dependencia
  y cada envío es una llamada facturable (US$0,01 por 1.000 pasado el millón gratis), unas 50 veces más
  caro por evento que una línea de registro.
- **La ruta como dimensión:** unas 150 métricas, cerca de US$45 al mes.
- **Leer los manifiestos al generar la página:** Next.js los escribe al final del build, después de
  prerenderizar; habría que compilar dos veces o mantener un JSON a mano.

## Consecuencias

- No hay permisos nuevos de IAM: la función ya escribe en su grupo de registros (14 días de
  retención). Las métricas se conservan 15 meses.
- El peor caso de abuso queda acotado por el límite de cada instancia y el de la cuenta (10 instancias):
  unos 4,5 GB de registros al mes, cerca de US$2,3. El límite de tasa del borde sigue delante.
- La E3 agrega una dimensión `Zone` por microfrontend sin cambiar el formato.
