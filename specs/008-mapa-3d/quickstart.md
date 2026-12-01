# Quickstart: Mapa 3D de sitios

## 1. En local

```powershell
node scripts/geo/build-map.ts <ruta a ne_10m_admin_1_states_provinces.geojson>
npm run test --workspace apps/web -- site-map
npm run e2e --workspace apps/web -- mapa.spec.ts
```

El script solo hace falta si cambian las coordenadas del catálogo o la simplificación: los archivos que
genera están en el repositorio.

## 2. Los datos

```powershell
curl.exe -sSI https://aisergio.dev/ViajaCol/geo/sitios.geojson
```

- Responde 200 con `content-type: application/geo+json` y 30 puntos.

## 3. El mapa

1. Abrir `/sitios`, elegir «Caribe» y pulsar «Ver en el mapa»: llega a `/mapa?region=caribe`.
2. En DevTools → Network, comprobar que no hay ningún fragmento de three antes de pulsar «Ver en 3D».
3. Elegir un sitio en la lista: su marcador se resalta y aparece «Ver ficha», que abre la ventana.
4. Pulsar «Ver en 3D»: el mapa en relieve aparece en el mismo espacio; un clic en un marcador lo elige.
5. «Ver como lista» devuelve a `/sitios?region=caribe`.
6. Lighthouse móvil de `/sitios`, `/mapa`, `/en/sitios` y `/en/mapa` (SC-001).
