# Quickstart: validar los microfrontends por zonas (spec 014)

Esta guía prueba las historias de la spec en local y en producción. Los contratos están en
[contracts/](./contracts/) y el modelo, en [data-model.md](./data-model.md).

## 1. En local: el sitio compuesto

Requisitos: Node ≥ 22.13 y `npm ci` en la raíz.

```bash
npm run dev:zones          # web en 3101, eventos en 3102 y el enrutador en 3000
# o, con los builds de producción:
npm run build:zones && npm run start:zones
```

| Paso | Resultado esperado |
|---|---|
| Abrir `http://localhost:3000/ViajaCol` y pulsar «Fiestas» | Carga `/ViajaCol/fiestas`. En DevTools > Network, el documento trae `x-viajacol-zone: eventos` y los scripts salen de `/ViajaCol/eventos-static/_next/static/…` (US1, US5) |
| Volver con «Sitios» | Documento con `x-viajacol-zone: web` y scripts de `/ViajaCol/_next/static/…` |
| En la lista de fiestas, abrir una fiesta | Navegación interna (sin documento nuevo en Network) y la foto en ventana (US1-6) |
| Desde la portada, abrir una fiesta de «Fiestas en tus fechas» o del buscador | Ficha completa de eventos, sin ventana (US1-8) |
| Pasar el puntero 1 s sobre «Fiestas» en Chrome y pulsar | DevTools > Application > Speculative loads muestra la página preparada; aparece al instante (US1-5) |
| Elegir tema oscuro en web y abrir el calendario | Pinta oscuro desde el primer cuadro (US1-7) |
| Sin sesión, «Agregar a Mi viaje» en una fiesta del calendario y luego abrir `/ViajaCol/mi-viaje` | La fiesta aparece en el borrador (US2-2) |
| `curl -s -o /dev/null -w '%{http_code}' -X POST -H 'sec-fetch-site: cross-site' localhost:3000/ViajaCol/api/mi-viaje/viajes/x/elementos` | `403` (US2-4) |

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

## 5. Despliegue independiente y restauración (US3)

1. Anotar la versión de web: `curl -s …/api/health`.
2. Fusionar un cambio que solo toque `apps/eventos/**`. En Actions > Despliegue, el job `zonas` devuelve
   `["eventos"]`, solo corre «Publicar eventos» y la versión de web no cambia.
3. Restaurar: Actions > Despliegue > «restaurar», zona `eventos`, versión vacía (la anterior). La salida
   dice `Alias live: N → N-1 … en X s`, con X < 60, y `…/api/eventos/health` muestra el commit anterior.
4. Volver a publicar (`publicar`, zona `eventos`) para dejar la última versión.

## 6. Observabilidad (US5)

- Visitar el calendario y una ficha de sitio, y cambiar de pestaña.
- En CloudWatch > Tableros > `viajacol-rum` aparecen series para `Zone=web` y `Zone=eventos` en menos de
  5 minutos.
- La consulta de Logs Insights muestra el p75 por zona y ruta.
