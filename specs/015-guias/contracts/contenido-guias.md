# Contrato: contenido de las guías

Reglas que cumple `apps/guias/src/content/guides.ts`. Las verifica `features/guides/model/guides.test.ts`
antes de cualquier build; si fallan, el PR no se fusiona.

## Forma

Ver [data-model.md](../data-model.md) (`Guide`, `GuideText`). Los dos idiomas son obligatorios y tienen la
misma cantidad de consejos.

## Referencias al catálogo

- Se escriben con el slug de la ficha y su categoría (`sitios`, `platos`, `experiencias`, `fiestas`).
- Deben existir en `@viajacol/content` y ser de la región de la guía.
- El orden de la lista es el orden en la página.
- Si el equipo de contenido retira o cambia de región una ficha, la prueba de guías falla en el PR que lo
  hace (el paquete de contenido publica todas las zonas, spec 014 FR-017a): el equipo de guías actualiza su
  referencia en el mismo PR.

## Redacción

- Texto práctico y vigente: temporadas, entradas a la región y consejos. Sin precios, horarios, tarifas ni
  fechas exactas que caduquen.
- Las fechas de las fiestas no se escriben en la guía: la tarjeta muestra los meses del catálogo y la ficha
  de la zona de eventos tiene las ediciones.
- Español de Colombia e inglés neutro; los nombres propios no se traducen.
