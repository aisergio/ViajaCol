# Quickstart: Cómo está hecho

## 1. En local

```powershell
npm run test --workspace apps/web -- routeModes rum web-vitals route-modes
npm run e2e --workspace apps/web -- como-esta-hecho.spec.ts
```

## 2. Las API

```powershell
curl.exe -sS https://aisergio.dev/ViajaCol/api/rutas
curl.exe -sS -o NUL -w "%{http_code}\n" -X POST --data-binary "{}" https://aisergio.dev/ViajaCol/api/rum
```

- `/api/rutas` trae `/[locale]/calendario` como `isr` de 3600 s y `/[locale]/mi-viaje/[tripId]` como
  `dynamic`. Repetida, la cabecera `x-cache` pasa a `Hit from cloudfront`.
- El POST vacío responde 400 y no registra nada.

## 3. La página y el RUM

1. Abrir «Cómo está hecho» desde el pie de página, en español y en inglés.
2. Desplegar «CloudFront» en el diagrama.
3. Ver TTFB y FCP en el panel; hacer clic para ver LCP; cambiar de pestaña y volver para ver INP y CLS.
4. Visitar dos o tres páginas más y cambiar de pestaña: el envío sale a `/api/rum` (DevTools → Network,
   filtro `rum`, tipo `beacon` o `ping`).
5. En CloudWatch, tablero `ViajaCol-RUM`: en menos de cinco minutos aparecen las muestras y el p75
   (SC-004). En Logs Insights del grupo de la función, `filter event = "rum"` muestra las líneas.
6. Lighthouse móvil de `/como-esta-hecho` y `/en/como-esta-hecho` (SC-001).
