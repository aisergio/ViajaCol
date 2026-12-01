#!/usr/bin/env bash
# Prueba de humo sobre la dirección pública (FR-014). Falla con el primer error y no imprime
# direcciones internas (CF_DOMAIN y FUNCTION_URL llegan como secretos del entorno).
set -euo pipefail

PUBLIC_URL="${PUBLIC_URL:-https://aisergio.dev/ViajaCol}"
: "${EXPECTED_VERSION:?Falta EXPECTED_VERSION}"
ORIGIN="${PUBLIC_URL%/*}"

fail() { echo "::error::Prueba de humo: $1"; exit 1; }
status() { curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$@"; }

# 1. La versión publicada (reintenta mientras arranca la función).
body=""
for _ in $(seq 1 12); do
  body=$(curl -fsS --max-time 20 "$PUBLIC_URL/api/health" || true)
  if [[ "$body" == *"\"version\":\"$EXPECTED_VERSION\""* ]]; then break; fi
  sleep 5
done
[[ "$body" == *"\"version\":\"$EXPECTED_VERSION\""* ]] || fail "la versión visible no es $EXPECTED_VERSION ($body)"
echo "✓ versión $EXPECTED_VERSION"

# 2. Páginas en ES y EN, y la 404 del sitio.
[[ $(status "$PUBLIC_URL") == 200 ]] || fail "la portada en español no responde 200"
[[ $(status "$PUBLIC_URL/en") == 200 ]] || fail "la portada en inglés no responde 200"
[[ $(status "$PUBLIC_URL/ruta-que-no-existe-$RANDOM") == 404 ]] || fail "una ruta inexistente no responde 404"
echo "✓ portada ES/EN y 404"

# 3. Cabeceras de seguridad (FR-006): en la portada, que pasa por CloudFront, y en la redirección
#    canónica, que genera el Worker.
security_headers() {
  local headers
  headers=$(curl -sSI --max-time 20 "$1" | tr -d '\r' | tr '[:upper:]' '[:lower:]')
  for name in strict-transport-security x-content-type-options referrer-policy content-security-policy x-frame-options permissions-policy; do
    grep -q "^$name:" <<<"$headers" || fail "falta la cabecera $name en $2"
  done
  if grep -q '^strict-transport-security:.*includesubdomains' <<<"$headers"; then fail "HSTS no debe incluir subdominios ($2)"; fi
}
security_headers "$PUBLIC_URL" "la portada"
security_headers "$ORIGIN/viajacol" "la redirección canónica"
echo "✓ cabeceras de seguridad"

# 4. Un POST cruza el borde y CloudFront con el cuerpo íntegro (hash para OAC).
post=$(curl -fsS --max-time 20 -X POST -H 'content-type: text/plain' --data-binary 'viajacol' "$PUBLIC_URL/api/health") ||
  fail "el POST por el borde falló"
[[ "$post" == *'"received":8'* ]] || fail "el POST llegó alterado ($post)"
echo "✓ POST por el borde"

# 5. Redirección canónica.
[[ $(status "$ORIGIN/viajacol") == 301 ]] || fail "/viajacol no redirige con 301"
echo "✓ redirección canónica"

# 6. Catálogo (spec 004): una foto desde S3 con su tipo y caché inmutable (FR-018), el índice de
#    búsqueda y una vista previa para redes.
media_path=$(curl -fsS --max-time 20 "$PUBLIC_URL" | grep -o '/ViajaCol/media/[a-z0-9/-]*-960\.webp' | head -n 1 || true)
[[ -n "$media_path" ]] || fail "la portada no enlaza ninguna foto del catálogo"
media_headers=$(curl -sSI --max-time 20 "$ORIGIN$media_path" | tr -d '\r' | tr '[:upper:]' '[:lower:]')
grep -q '^http/[0-9.]* 200' <<<"$media_headers" || fail "la foto $media_path no responde 200"
grep -q '^content-type: image/webp' <<<"$media_headers" || fail "la foto $media_path no es image/webp"
grep -q '^cache-control:.*immutable' <<<"$media_headers" || fail "la foto $media_path no tiene caché inmutable"
[[ $(status "$PUBLIC_URL/api/search-index/es") == 200 ]] || fail "el índice de búsqueda no responde 200"
og_type=$(curl -sS -o /dev/null -w '%{content_type}' --max-time 20 "$PUBLIC_URL/api/og/sitios/es/valle-de-cocora")
[[ "$og_type" == image/jpeg* ]] || fail "la vista previa para redes no es image/jpeg ($og_type)"
echo "✓ fotos, buscador y vista previa"

# 7. Cuenta (spec 006): «Entrar» lleva a Cognito, «Mi cuenta» pide sesión y sin sesión no hay nombre.
signin_location=$(curl -sS -o /dev/null -w '%{redirect_url}' --max-time 20 "$PUBLIC_URL/entrar")
[[ "$signin_location" == https://*.amazoncognito.com/oauth2/authorize* ]] || fail "«Entrar» no redirige a Cognito"
[[ $(status "$PUBLIC_URL/cuenta") == 307 ]] || fail "«Mi cuenta» sin sesión no redirige a «Entrar»"
[[ $(status "$PUBLIC_URL/api/cuenta/yo") == 401 ]] || fail "/api/cuenta/yo sin sesión no responde 401"
[[ $(status "$PUBLIC_URL/api/auth/ok") == 200 ]] || fail "la ruta de autenticación no responde"
[[ $(status "$PUBLIC_URL/cuenta/confirmar") == 200 ]] || fail "«Confirma tu cuenta» no responde 200"
[[ $(status "$PUBLIC_URL/en/cuenta/confirmar") == 200 ]] || fail "«Confirm your account» no responde 200"
echo "✓ cuenta: entrar, página privada, sesión y confirmación"

# 8. Mi viaje (spec 007): sin sesión la lista muestra el borrador y un viaje pide «Entrar». Un enlace
#    compartido con formato válido que no existe responde 404: consulta el índice de DynamoDB, así que
#    también comprueba la tabla y el permiso de la función.
[[ $(status "$PUBLIC_URL/mi-viaje") == 200 ]] || fail "«Mi viaje» sin sesión no responde 200"
[[ $(status "$PUBLIC_URL/mi-viaje/00000000-0000-0000-0000-000000000000") == 307 ]] ||
  fail "un viaje sin sesión no redirige a «Entrar»"
[[ $(status "$PUBLIC_URL/viaje/AAAAAAAAAAAAAAAAAAAAAA") == 404 ]] || fail "un enlace compartido inexistente no responde 404"
[[ $(status "$PUBLIC_URL/api/og/viaje/AAAAAAAAAAAAAAAAAAAAAA") == 404 ]] ||
  fail "la vista previa de un enlace inexistente no responde 404"
echo "✓ mi viaje: borrador, viaje privado y enlace compartido"

# 9. Calendario de fiestas (spec 005): la API lee la tabla de ediciones, así que también comprueba la
#    tabla, la semilla y el permiso de la función; la CDN la guarda una hora. La página se dibuja en
#    el servidor y se regenera cada hora (ISR, research D-11): el HTML ya trae las tarjetas.
festivals_body=$(curl -fsS --max-time 20 "$PUBLIC_URL/api/fiestas") || fail "/api/fiestas no responde 200"
editions=$(grep -o '"festival":' <<<"$festivals_body" | wc -l)
((editions >= 24)) || fail "/api/fiestas trae $editions ediciones (se esperaban 24 o más)"
festivals_cache=$(curl -sSI --max-time 20 "$PUBLIC_URL/api/fiestas" | tr -d '\r' | tr '[:upper:]' '[:lower:]')
grep -q '^cache-control:.*s-maxage=3600' <<<"$festivals_cache" || fail "/api/fiestas no tiene caché de CDN"
calendar_page=$(curl -fsS -D - --max-time 20 "$PUBLIC_URL/calendario") || fail "el calendario no responde 200"
grep -qi '^cache-control:.*s-maxage=3600' <<<"$calendar_page" || fail "el calendario no se regenera cada hora"
grep -q 'Fuente de las fechas' <<<"$calendar_page" || fail "el HTML del calendario no trae las tarjetas"
[[ $(status "$PUBLIC_URL/en/calendario") == 200 ]] || fail "el calendario en inglés no responde 200"
echo "✓ calendario: ediciones con caché y página dibujada en el servidor"

# 10. Recomendador (spec 009): la página estática y la API del clima. Open-Meteo es externo: si falla,
#     la ruta responde 503 sin caché y el asistente sigue sin clima (FR-011), así que el 503 no frena
#     el despliegue; un 200 debe traer el clima de los lugares.
[[ $(status "$PUBLIC_URL/recomendador") == 200 ]] || fail "el recomendador no responde 200"
[[ $(status "$PUBLIC_URL/en/recomendador") == 200 ]] || fail "el recomendador en inglés no responde 200"
climate_date=$(TZ=America/Bogota date -d '+30 days' +%F)
climate_file=$(mktemp)
climate_status=$(curl -sS -o "$climate_file" -w '%{http_code}' --max-time 20 \
  "$PUBLIC_URL/api/clima/$climate_date/7")
case "$climate_status" in
  200) grep -q '"places":\[{"key":' "$climate_file" || fail "/api/clima no trae el clima de los lugares" ;;
  503) echo "::warning::Open-Meteo no respondió: el recomendador sigue sin clima" ;;
  *) fail "/api/clima responde $climate_status" ;;
esac
echo "✓ recomendador: página y clima"

# 11. Portada personalizada (spec 010): el HTML sigue siendo el mismo para todos y CloudFront lo puede
#     guardar (FR-001), con la franja «Para ti» en su estado sin sesión. La API del próximo viaje es
#     privada: sin sesión responde 401 sin caché (FR-005).
home_page=$(curl -fsS -D - --max-time 20 "$PUBLIC_URL") || fail "la portada no responde 200"
home_cache=$(grep -i '^cache-control:' <<<"$home_page" | tr -d '\r' | tr '[:upper:]' '[:lower:]')
[[ "$home_cache" == *s-maxage=* && "$home_cache" != *private* && "$home_cache" != *no-store* ]] ||
  fail "la portada dejó de ser cacheable ($home_cache)"
grep -q 'Tu próximo viaje' <<<"$home_page" || fail "el HTML de la portada no trae la franja «Para ti»"
next_trip=$(curl -sS -o /dev/null -D - --max-time 20 "$PUBLIC_URL/api/mi-viaje/proximo" |
  tr -d '\r' | tr '[:upper:]' '[:lower:]')
grep -q '^http/[0-9.]* 401' <<<"$next_trip" || fail "/api/mi-viaje/proximo sin sesión no responde 401"
grep -q '^cache-control: private, no-store' <<<"$next_trip" || fail "/api/mi-viaje/proximo no es privada"
echo "✓ portada personalizada: HTML cacheable y API privada"

# 12. Cómo está hecho (spec 011): la página, la API de rutas (lee los manifiestos del build en la
#     función) y el RUM, que rechaza lo que no cumple el contrato. Ningún envío de aquí es válido: la
#     prueba no deja métricas falsas en CloudWatch.
[[ $(status "$PUBLIC_URL/como-esta-hecho") == 200 ]] || fail "«Cómo está hecho» no responde 200"
[[ $(status "$PUBLIC_URL/en/como-esta-hecho") == 200 ]] || fail "«How it's built» no responde 200"
routes_body=$(curl -fsS --max-time 20 "$PUBLIC_URL/api/rutas") || fail "/api/rutas no responde 200"
grep -q '"route":"/\[locale\]/calendario","kind":"page","mode":"isr"' <<<"$routes_body" ||
  fail "/api/rutas no trae el calendario como ISR"
[[ $(status -X POST -H 'content-type: text/plain' --data-binary '{}' "$PUBLIC_URL/api/rum") == 400 ]] ||
  fail "/api/rum no rechaza un envío inválido"
[[ $(status -X POST -H 'sec-fetch-site: cross-site' --data-binary '{}' "$PUBLIC_URL/api/rum") == 403 ]] ||
  fail "/api/rum no rechaza un envío de otro sitio"
too_large=$(head -c 5000 /dev/zero | tr '\0' 'a')
[[ $(status -X POST --data-binary "$too_large" "$PUBLIC_URL/api/rum") == 413 ]] ||
  fail "/api/rum no rechaza un cuerpo de más de 4 KB"
echo "✓ cómo está hecho: página, rutas del build y RUM"

# 13. Mapa de sitios (spec 008): la página estática trae el póster y la lista en el HTML (el 3D solo
#     se descarga al pedirlo) y el GeoJSON de los sitios sale con su tipo y 30 puntos.
map_page=$(curl -fsS --max-time 20 "$PUBLIC_URL/mapa") || fail "el mapa no responde 200"
grep -q 'site-map-department' <<<"$map_page" || fail "el HTML del mapa no trae el póster"
[[ $(status "$PUBLIC_URL/en/mapa") == 200 ]] || fail "el mapa en inglés no responde 200"
geo=$(curl -fsS -D - --max-time 20 "$PUBLIC_URL/geo/sitios.geojson") || fail "el GeoJSON no responde 200"
grep -qi '^content-type: application/geo+json' <<<"$geo" || fail "el GeoJSON no tiene su tipo"
points=$(grep -o '"type": "Point"' <<<"$geo" | wc -l)
((points == 30)) || fail "el GeoJSON trae $points puntos (se esperaban 30)"
echo "✓ mapa: póster, lista y GeoJSON"

# 14. Acceso directo al origen: 403 (US4).
if [ -n "${CF_DOMAIN:-}" ]; then
  [[ $(status "https://$CF_DOMAIN/ViajaCol") == 403 ]] || fail "CloudFront directo no responde 403"
fi
if [ -n "${FUNCTION_URL:-}" ]; then
  [[ $(status "$FUNCTION_URL") == 403 ]] || fail "la Function URL directa no responde 403"
fi
echo "✓ origen protegido"

echo "Prueba de humo superada"
