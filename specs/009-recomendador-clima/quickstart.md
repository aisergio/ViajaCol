# Quickstart: Recomendador con clima

## 1. En local

```powershell
npm run test --workspace apps/web -- recommender climate
npm run e2e --workspace apps/web -- recomendador.spec.ts
```

## 2. La API del clima

```powershell
curl.exe -sS https://aisergio.dev/ViajaCol/api/clima/<fecha a 10 días>/7
curl.exe -sS https://aisergio.dev/ViajaCol/api/clima/<fecha a 3 meses>/7
```

- La primera responde `"mode":"forecast"` y la segunda `"mode":"typical"`, cada una con unos 42 lugares.
- Repetir una petición: la cabecera `x-cache` pasa a `Hit from cloudfront` (SC-004).

## 3. El asistente

1. Abrir `/recomendador` y `/en/recomendador` desde el menú.
2. Elegir una fecha, «Cálido», «Naturaleza» y «Una semana»: salen dos regiones con su clima.
3. «Agregar a Mi viaje» en un sitio sin sesión: queda en el borrador.
4. Con sesión, «Crear viaje con estas fechas»: se abre el viaje nuevo con esas fechas.
5. Lighthouse móvil de `/recomendador` (SC-002).
