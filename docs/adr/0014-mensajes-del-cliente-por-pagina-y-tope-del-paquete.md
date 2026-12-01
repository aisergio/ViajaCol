# ADR 0014 — Mensajes del cliente por página y tope del paquete de Lambda

- **Estado**: aceptado (2026-12-01)
- **Contexto**:
  - el despliegue #49 (spec 011) falló al publicar: Lambda rechazó el código porque descomprimido pasaba
    de 250 MiB (262 144 000 bytes);
  - `NextIntlClientProvider` sin `messages` en el layout del idioma mandaba el catálogo completo (31 KB
    por idioma) a cada página. En las 527 rutas pre-renderizadas eso es una copia en el HTML y otras tres
    en los archivos `.rsc`, y todas viajan en el paquete;
  - `build-web.sh` copiaba `public` dentro de la `public` que ya trae la salida standalone: 28 MiB de
    fotos, que se sirven desde S3, viajaban en `public/public`, y `geo/` quedaba donde el servidor no la
    encuentra;
  - nada avisaba antes de publicar: el CI solo medía el zip (98 MiB) y el tamaño descomprimido lo mide
    Lambda al recibir el código.

## Decisión

- **El layout manda solo lo de todas las páginas:** `layoutClientMessages` quita del proveedor del
  layout las rutas de `PAGE_ONLY_MESSAGES` (`howBuilt`, `recommender`, `home`, las de la cuenta, las del
  editor de viajes y las que solo usa el servidor). Cada página pasa de 31,4 KB a 8 KB de mensajes.
- **Las páginas que las usan llevan su proveedor:** `FullMessagesLayout` (layout de segmento en
  `como-esta-hecho`, `recomendador`, `cuenta` y `mi-viaje`) y un `NextIntlClientProvider` en la portada
  heredan el catálogo completo. Fijan el idioma antes, así que las páginas estáticas siguen siéndolo.
- **Guardia en las pruebas:** `clientMessages.test.ts` falla si un componente fuera de esas páginas usa
  una ruta de `PAGE_ONLY_MESSAGES`.
- **`public` en su sitio y sin fotos (PR #33):** `build-web.sh` copia el contenido de `public`, no la
  carpeta, y quita `media`.
- **Tope antes de publicar (PR #33):** `build-web.sh` suma el tamaño descomprimido; falla por encima de
  250 MiB y avisa por encima del 90 %. El CI lo corre en cada PR («Paquete de Lambda (standalone)»).

## Alternativas descartadas

- **Imagen de contenedor (hasta 10 GB):** cambia la plataforma (ECR, arranque en frío, Terraform) a días
  de la entrega.
- **Pre-renderizar menos fichas (ISR a pedido):** el primer visitante de cada ficha esperaría el render y
  cambiarían los modos de la spec 004.
- **Quitar solo `howBuilt`:** devolvía el paquete al borde del límite, sin espacio para la spec 008.
- **Solo el arreglo de `public`:** cabe, pero en 231 MiB (despliegue #59), por encima del aviso del 90 %
  y con 19 MiB para lo que falte.

## Consecuencias

- En el CI el paquete baja de 231 MiB (solo con el arreglo de `public`) a 203 MiB descomprimido; en local,
  188 MiB. El CI publica su tamaño en cada PR.
- Un componente de cliente nuevo que use un espacio de `PAGE_ONLY_MESSAGES` en otra página necesita que
  esa página lleve `FullMessagesLayout`; la prueba lo recuerda.
- `/ViajaCol/geo/sitios.geojson` (mapa 3D de la spec 008) queda en la ruta que sirve la función.
