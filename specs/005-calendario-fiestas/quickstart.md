# Quickstart: Calendario de fiestas

## 1. Desarrollo local

- `apps/web/.env.local`: `EVENTS_TABLE=viajacol-events` y la región de siempre. Con el perfil
  `viajacol` de AWS activo, `/api/fiestas` lee la tabla real (solo lectura).
- Sin `EVENTS_TABLE`, la API responde 503 y el calendario muestra el error con «Reintentar». El resto del
  sitio y el inicio de sesión no dependen de esta variable.
- Las pruebas E2E no necesitan AWS: interceptan `/api/fiestas` y responden con la semilla.

## 2. Infraestructura (antes de aprobar el despliegue)

```powershell
./scripts/infra/tf.ps1 live plan
./scripts/infra/tf.ps1 live apply
```

El plan debe crear la tabla `viajacol-events`, sus 26 filas y el permiso `events` de la función, y
agregar `EVENTS_TABLE` a la función. La diferencia de `observability` del Worker no tiene efecto.

## 3. Cambiar una fecha

1. Editar la edición en `infra/live/seeds/festival-editions.json`: fechas, `status`, `source` y, si es
   estimada, `rule`.
2. `npx vitest run src/domain` en `apps/web`: la prueba de la semilla valida slugs, fechas y fuentes.
3. `tf.ps1 live plan` debe mostrar solo esa fila; luego `apply`.
4. El sitio la muestra en una hora o menos (caché de CloudFront), sin publicar.

No se cambian fechas en la consola: el siguiente `apply` las revertiría (research D-02).

## 4. Verificación después de publicar (T040)

1. Abrir `https://aisergio.dev/ViajaCol/calendario` y `/en/calendario`: doce meses desde el actual, con
   las fiestas y la marca de estimadas.
2. Filtrar por región y UNESCO, recargar, copiar la dirección en otra pestaña y usar «atrás».
3. `curl -sI …/api/fiestas` dos veces: `cache-control` con `s-maxage=3600` y, la segunda vez,
   `x-cache: Hit from cloudfront` (SC-004).
4. En la ficha de una fiesta, la cuenta regresiva de su próxima edición.
5. Con sesión y un viaje que se cruce con una edición, «Agregar a Mi viaje» desde el calendario propone
   ese viaje y el día; la fiesta aparece en ese día.
6. Lighthouse móvil del calendario: 90 o más, LCP ≤ 2,5 s y CLS ≤ 0,1 (SC-002). La lista de fiestas y
   una ficha conservan sus resultados.
7. `curl -sI …/calendario`: `cache-control: s-maxage=3600`, y el HTML ya trae las tarjetas («Fuente de
   las fechas») sin JavaScript (research D-11).
