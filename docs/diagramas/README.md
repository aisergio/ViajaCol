# Diagramas de la infraestructura

Tres diagramas para los documentos de las entregas y para ver cómo cambió la arquitectura entre la
Entrega 2 y la Entrega 3. Ninguno tiene datos personales.

| Diagrama                                                | Archivos                                                                               | Cómo se hizo                                                                                                     | Cómo se edita                                                                                                                                            |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Antes y después (E2 → E3)                               | `antes-y-despues-e2-e3.drawio`, `.drawio.png` y `.drawio.svg`                          | Con el MCP de draw.io (`create_diagram`, flechas enrutadas con libavoid) y exportado con su visor                | Se abre en draw.io: app.diagrams.net, la app de escritorio o la extensión de VS Code. El PNG y el SVG también se abren y editan, porque llevan el diagrama adentro |
| Infraestructura de AWS al cierre de la Entrega 2        | `infraestructura-aws-al-cierre-de-la-e2.svg` y `.png`                                  | `infraestructura-e2.mjs` dibuja el SVG a partir del Terraform de la etiqueta `e2` y lo pasa a PNG con Chrome     | Se cambia el script y se vuelve a correr                                                                                                                 |
| Infraestructura de AWS con las zonas de la Entrega 3    | `infraestructura-aws-con-las-zonas-de-la-e3.svg` y `.png`                              | `infraestructura-e3.mjs`, a partir del Terraform de `main` (spec 014)                                            | Igual que el anterior                                                                                                                                    |

## Antes y después

Misma cuenta de AWS, mismo Worker de Cloudflare y misma distribución de CloudFront. Cambian cuántas
apps hay detrás, quién lee cada tabla y cómo se publica cada parte.

![Antes y después: una sola app Next.js en Lambda al cierre de la E2 y una función por zona en la E3](antes-y-despues-e2-e3.drawio.png)

## Al cierre de la Entrega 2

Etiqueta `e2` (commit `fdee168`): una sola app Next.js en Lambda, detrás de CloudFront y de un
Worker de Cloudflare.

![Infraestructura de AWS al cierre de la Entrega 2](infraestructura-aws-al-cierre-de-la-e2.png)

## Con las zonas de la Entrega 3

Muestra la arquitectura una vez hecho el corte de la spec 014
([quickstart §5](../../specs/014-microfrontends/quickstart.md)): una función por zona, el mapa de
zonas como fuente única del reparto y la zona guías de la spec 015, que aún se construye.

![Infraestructura de AWS con las zonas de la Entrega 3](infraestructura-aws-con-las-zonas-de-la-e3.png)

## Volver a generar los diagramas de AWS

Desde la raíz del repositorio, con las dependencias instaladas (`npm ci`) y Google Chrome:

```sh
node docs/diagramas/infraestructura-e2.mjs
node docs/diagramas/infraestructura-e3.mjs
```

Cada script escribe su SVG y un PNG a doble resolución en esta carpeta.
