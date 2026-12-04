# Contrato: RUM distribuido (beacon v1)

Cada zona monta el manejador compartido (`@viajacol/shell/server/rum`) en su propia ruta, tomada del mapa
de zonas: `/ViajaCol/api/rum` en web y `/ViajaCol/api/eventos/rum` en eventos. El `WebVitalsReporter` de
cada página envía a la ruta de su zona.

## Cuerpo (`v: 1`)

```json
{
  "v": 1,
  "zone": "eventos",
  "navs": [{ "path": "/calendario", "type": "navigate", "metrics": { "LCP": 1830, "CLS": 0.02 } }]
}
```

- `zone` es **nuevo y opcional** (cambio compatible): si llega, debe ser una zona del mapa **y** la misma
  que recibe el envío; si no, la respuesta es 400. Los envíos sin `zone` (pestañas abiertas antes de la
  publicación) se aceptan con la zona que los recibe.
- Lo demás no cambia (spec 011): ≤ 4 KB, mismo origen, máximo 10 navegaciones, ruta sin consulta ni
  fragmento, métricas acotadas y 30 navegaciones por minuto por instancia.

## Respuestas

204 sin cuerpo. Con un error, 400 `invalid`, 403 `origin`, 413 `too-large` o 429 `rate`, siempre con
`no-store`.

## Línea EMF

Namespace `ViajaCol/RUM`, dimensión `Zone` = zona que recibe y métricas `LCP`, `INP`, `CLS`, `FCP` y
`TTFB`. La ruta se calcula con las plantillas del build de esa zona. Cada zona escribe en su propio grupo
de registros: `/aws/lambda/viajacol-<zona>`.

El tablero `viajacol-rum` muestra una serie por zona en cada gráfico y una consulta de Logs Insights sobre
los dos grupos, con el p75 por zona y ruta.
