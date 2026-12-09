#!/usr/bin/env bash
# Prueba de humo de una zona sobre la dirección pública (spec 003 FR-014; spec 014 FR-019). Falla con el
# primer error y no imprime direcciones internas (CF_DOMAIN y FUNCTION_URL llegan como secretos).
#
# Uso: bash scripts/deploy/smoke.sh <zona>      (web por defecto)
set -euo pipefail

ZONE="${1:-web}"
PUBLIC_URL="${PUBLIC_URL:-https://aisergio.dev/ViajaCol}"
: "${EXPECTED_VERSION:?Falta EXPECTED_VERSION}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ORIGIN="${PUBLIC_URL%/*}"
HEALTH="$ORIGIN$(node "$ROOT/scripts/deploy/zone-info.mjs" "$ZONE" health)"
RUM="$ORIGIN$(node "$ROOT/scripts/deploy/zone-info.mjs" "$ZONE" rum)"

fail() {
  echo "::error::Prueba de humo ($ZONE): $1"
  exit 1
}
status() { curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$@"; }
header_of() {
  curl -sSI --max-time 20 "$1" | tr -d '\r' | awk -v name="$2" 'tolower($1) == name ":" { print $2 }' | tail -n 1
}

# La versión publicada (reintenta mientras arranca la función).
check_version() {
  local body=""
  for _ in $(seq 1 12); do
    body=$(curl -fsS --max-time 20 "$HEALTH" || true)
    if [[ "$body" == *"\"version\":\"$EXPECTED_VERSION\""* ]]; then break; fi
    sleep 5
  done
  [[ "$body" == *"\"version\":\"$EXPECTED_VERSION\""* ]] || fail "la versión visible no es $EXPECTED_VERSION ($body)"
  [[ "$body" == *"\"zone\":\"$ZONE\""* ]] || fail "la ruta de salud no dice la zona $ZONE ($body)"
  echo "✓ versión $EXPECTED_VERSION en la zona $ZONE"
}

# Cada respuesta dice qué zona la produjo (FR-006).
check_zone() {
  local zone
  zone=$(header_of "$1" x-viajacol-zone)
  [[ "$zone" == "$ZONE" ]] || fail "$1 responde la zona '${zone:-ninguna}' y se esperaba $ZONE"
}

# Cabeceras de seguridad (spec 003, FR-006).
security_headers() {
  local headers
  headers=$(curl -sSI --max-time 20 "$1" | tr -d '\r' | tr '[:upper:]' '[:lower:]')
  for name in strict-transport-security x-content-type-options referrer-policy content-security-policy x-frame-options permissions-policy; do
    grep -q "^$name:" <<<"$headers" || fail "falta la cabecera $name en $2"
  done
  if grep -q '^strict-transport-security:.*includesubdomains' <<<"$headers"; then fail "HSTS no debe incluir subdominios ($2)"; fi
}

# RUM de la zona (spec 011; spec 014 contracts/rum.md): rechaza lo que no cumple el contrato. Ningún envío
# de aquí es válido: la prueba no deja métricas falsas en CloudWatch.
check_rum() {
  [[ $(status -X POST -H 'content-type: text/plain' --data-binary '{}' "$RUM") == 400 ]] ||
    fail "el RUM no rechaza un envío inválido"
  [[ $(status -X POST -H 'sec-fetch-site: cross-site' --data-binary '{}' "$RUM") == 403 ]] ||
    fail "el RUM no rechaza un envío de otro sitio"
  local too_large
  too_large=$(head -c 5000 /dev/zero | tr '\0' 'a')
  [[ $(status -X POST --data-binary "$too_large" "$RUM") == 413 ]] || fail "el RUM no rechaza un cuerpo de más de 4 KB"
  echo "✓ RUM de la zona: rechaza envíos inválidos, de otro sitio y grandes"
}

# Fuentes de una zona con prefijo propio (ADR 0015, «CSS en línea en las zonas con prefijo»): el CSS en
# línea de la página y las hojas de la zona solo piden archivos bajo ese prefijo, y cada uno responde 200.
# Con el CSS en línea sin corregir, Turbopack las pedía a la carpeta de web (403 si web no las tenía).
check_zone_fonts() {
  local page="$1" prefix="$2" css css_body ref fonts="" file count=0
  font_ref() { tr -d "\"'" <<<"${1:4:${#1}-5}"; } # url(…) → ruta, sin comillas
  for ref in $(grep -o 'url([^)]*\.woff2)' <<<"$page" | sort -u || true); do
    ref=$(font_ref "$ref")
    [[ "$ref" == "$prefix"/_next/static/media/* ]] || fail "el CSS en línea pide una fuente fuera de $prefix: $ref"
    fonts+="$ref"$'\n'
  done
  for css in $(grep -o "$prefix/_next/static/chunks/[^\"]*\.css" <<<"$page" | sort -u || true); do
    css_body=$(curl -fsS --max-time 20 "$ORIGIN$css") || fail "la hoja $css no responde 200"
    for ref in $(grep -o 'url([^)]*\.woff2)' <<<"$css_body" | sort -u || true); do
      ref=$(font_ref "$ref")
      case "$ref" in
        ../media/*) fonts+="${css%/chunks/*}/media/${ref#../media/}"$'\n' ;;
        "$prefix"/_next/static/media/*) fonts+="$ref"$'\n' ;;
        *) fail "la hoja $css pide una fuente fuera de $prefix: $ref" ;;
      esac
    done
  done
  for file in $(sort -u <<<"$fonts"); do
    [[ $(status "$ORIGIN$file") == 200 ]] || fail "la fuente $file no responde 200"
    count=$((count + 1))
  done
  ((count > 0)) || fail "la página no declara fuentes bajo $prefix"
  echo "✓ $count fuentes de la zona bajo su prefijo, con 200"
}

# Acceso directo a la Function URL de la zona: 403 (spec 003, US4). La dirección no se imprime.
check_function_url() {
  local url="$1"
  [[ -z "$url" ]] && return 0
  [[ $(status "$url") == 403 ]] || fail "la Function URL directa de $ZONE no responde 403"
  echo "✓ Function URL de $ZONE protegida"
}

smoke_web() {
  check_version

  [[ $(status "$PUBLIC_URL") == 200 ]] || fail "la portada en español no responde 200"
  [[ $(status "$PUBLIC_URL/en") == 200 ]] || fail "la portada en inglés no responde 200"
  [[ $(status "$PUBLIC_URL/ruta-que-no-existe-$RANDOM") == 404 ]] || fail "una ruta inexistente no responde 404"
  check_zone "$PUBLIC_URL"
  check_zone "$PUBLIC_URL/sitios"
  echo "✓ portada ES/EN, 404 y cabecera de zona"

  # Cabeceras de seguridad en la portada (CloudFront) y en la redirección canónica (Worker).
  security_headers "$PUBLIC_URL" "la portada"
  security_headers "$ORIGIN/viajacol" "la redirección canónica"
  echo "✓ cabeceras de seguridad"

  # Un POST cruza el borde y CloudFront con el cuerpo íntegro (hash para OAC).
  local post
  post=$(curl -fsS --max-time 20 -X POST -H 'content-type: text/plain' --data-binary 'viajacol' "$HEALTH") ||
    fail "el POST por el borde falló"
  [[ "$post" == *'"received":8'* ]] || fail "el POST llegó alterado ($post)"
  [[ $(status "$ORIGIN/viajacol") == 301 ]] || fail "/viajacol no redirige con 301"
  echo "✓ POST por el borde y redirección canónica"

  # Catálogo (spec 004): una foto desde S3 con su tipo y caché inmutable, el buscador y una vista previa.
  local media_path media_headers og_type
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

  # Cuenta (spec 006).
  local signin_location
  signin_location=$(curl -sS -o /dev/null -w '%{redirect_url}' --max-time 20 "$PUBLIC_URL/entrar")
  [[ "$signin_location" == https://*.amazoncognito.com/oauth2/authorize* ]] || fail "«Entrar» no redirige a Cognito"
  [[ $(status "$PUBLIC_URL/cuenta") == 307 ]] || fail "«Mi cuenta» sin sesión no redirige a «Entrar»"
  [[ $(status "$PUBLIC_URL/api/cuenta/yo") == 401 ]] || fail "/api/cuenta/yo sin sesión no responde 401"
  [[ $(status "$PUBLIC_URL/api/auth/ok") == 200 ]] || fail "la ruta de autenticación no responde"
  [[ $(status "$PUBLIC_URL/cuenta/confirmar") == 200 ]] || fail "«Confirma tu cuenta» no responde 200"
  [[ $(status "$PUBLIC_URL/en/cuenta/confirmar") == 200 ]] || fail "«Confirm your account» no responde 200"
  echo "✓ cuenta: entrar, página privada, sesión y confirmación"

  # Mi viaje (spec 007) y su interfaz HTTP para otras zonas (spec 014, contrato mi-viaje v1).
  [[ $(status "$PUBLIC_URL/mi-viaje") == 200 ]] || fail "«Mi viaje» sin sesión no responde 200"
  [[ $(status "$PUBLIC_URL/mi-viaje/00000000-0000-0000-0000-000000000000") == 307 ]] ||
    fail "un viaje sin sesión no redirige a «Entrar»"
  [[ $(status "$PUBLIC_URL/viaje/AAAAAAAAAAAAAAAAAAAAAA") == 404 ]] || fail "un enlace compartido inexistente no responde 404"
  [[ $(status "$PUBLIC_URL/api/og/viaje/AAAAAAAAAAAAAAAAAAAAAA") == 404 ]] ||
    fail "la vista previa de un enlace inexistente no responde 404"
  [[ $(status "$PUBLIC_URL/api/mi-viaje/viajes") == 401 ]] || fail "/api/mi-viaje/viajes sin sesión no responde 401"
  [[ $(status -X POST -H 'sec-fetch-site: cross-site' -H 'content-type: application/json' --data-binary '{}' \
    "$PUBLIC_URL/api/mi-viaje/viajes/x/elementos") == 403 ]] || fail "agregar desde otro sitio no responde 403"
  echo "✓ mi viaje: borrador, viaje privado, enlace compartido e interfaz entre zonas"

  # Recomendador (spec 009). Open-Meteo es externo: un 503 no frena el despliegue.
  [[ $(status "$PUBLIC_URL/recomendador") == 200 ]] || fail "el recomendador no responde 200"
  [[ $(status "$PUBLIC_URL/en/recomendador") == 200 ]] || fail "el recomendador en inglés no responde 200"
  local climate_date climate_file climate_status
  climate_date=$(TZ=America/Bogota date -d '+30 days' +%F)
  climate_file=$(mktemp)
  climate_status=$(curl -sS -o "$climate_file" -w '%{http_code}' --max-time 20 "$PUBLIC_URL/api/clima/$climate_date/7")
  case "$climate_status" in
    200) grep -q '"places":\[{"key":' "$climate_file" || fail "/api/clima no trae el clima de los lugares" ;;
    503) echo "::warning::Open-Meteo no respondió: el recomendador sigue sin clima" ;;
    *) fail "/api/clima responde $climate_status" ;;
  esac
  echo "✓ recomendador: página y clima"

  # Portada personalizada (spec 010): HTML cacheable y API privada.
  local home_page home_cache next_trip
  home_page=$(curl -fsS -D - --max-time 20 "$PUBLIC_URL") || fail "la portada no responde 200"
  home_cache=$(grep -i '^cache-control:' <<<"$home_page" | tr -d '\r' | tr '[:upper:]' '[:lower:]')
  [[ "$home_cache" == *s-maxage=* && "$home_cache" != *private* && "$home_cache" != *no-store* ]] ||
    fail "la portada dejó de ser cacheable ($home_cache)"
  grep -q 'Tu próximo viaje' <<<"$home_page" || fail "el HTML de la portada no trae la franja «Para ti»"
  grep -q 'type="speculationrules"' <<<"$home_page" || fail "la portada no trae las reglas de precarga entre zonas"
  next_trip=$(curl -sS -o /dev/null -D - --max-time 20 "$PUBLIC_URL/api/mi-viaje/proximo" | tr -d '\r' | tr '[:upper:]' '[:lower:]')
  grep -q '^http/[0-9.]* 401' <<<"$next_trip" || fail "/api/mi-viaje/proximo sin sesión no responde 401"
  grep -q '^cache-control: private, no-store' <<<"$next_trip" || fail "/api/mi-viaje/proximo no es privada"
  echo "✓ portada personalizada: HTML cacheable, precarga entre zonas y API privada"

  # Cómo está hecho (spec 011): la página, la API de rutas del build de web y el RUM de web.
  [[ $(status "$PUBLIC_URL/como-esta-hecho") == 200 ]] || fail "«Cómo está hecho» no responde 200"
  [[ $(status "$PUBLIC_URL/en/como-esta-hecho") == 200 ]] || fail "«How it's built» no responde 200"
  local routes_body
  routes_body=$(curl -fsS --max-time 20 "$PUBLIC_URL/api/rutas") || fail "/api/rutas no responde 200"
  grep -q '"route":"/\[locale\]/sitios/\[slug\]","kind":"page","mode":"static"' <<<"$routes_body" ||
    fail "/api/rutas no trae las fichas de sitios como estáticas"
  check_rum

  # Asistente de viaje (spec 012, FR-024): salud y rechazos, sin llamar al modelo ni gastar los límites.
  local assistant
  assistant=$(curl -fsS --max-time 20 "$PUBLIC_URL/api/asistente") || fail "/api/asistente no responde 200"
  [[ "$assistant" == *'"status":"ok"'* ]] || fail "la salud del asistente no dice ok ($assistant)"
  [[ $(status -X POST -H 'content-type: application/json' -H 'sec-fetch-site: cross-site' \
    --data-binary '{}' "$PUBLIC_URL/api/asistente") == 403 ]] || fail "el asistente no rechaza otro sitio"
  [[ $(status -X POST -H 'content-type: application/json' -H 'sec-fetch-site: same-origin' \
    --data-binary '{}' "$PUBLIC_URL/api/asistente") == 400 ]] || fail "el asistente no rechaza una entrada inválida"
  grep -q '"route":"/api/asistente"' <<<"$routes_body" || fail "/api/rutas no trae la ruta del asistente"
  echo "✓ asistente: salud, otro sitio, entrada inválida y ruta en «Cómo está hecho»"

  # Mapa de sitios (spec 008).
  local map_page geo points
  map_page=$(curl -fsS --max-time 20 "$PUBLIC_URL/mapa") || fail "el mapa no responde 200"
  grep -q 'site-map-department' <<<"$map_page" || fail "el HTML del mapa no trae el póster"
  [[ $(status "$PUBLIC_URL/en/mapa") == 200 ]] || fail "el mapa en inglés no responde 200"
  geo=$(curl -fsS -D - --max-time 20 "$PUBLIC_URL/geo/sitios.geojson") || fail "el GeoJSON no responde 200"
  grep -qi '^content-type: application/geo+json' <<<"$geo" || fail "el GeoJSON no tiene su tipo"
  points=$(grep -o '"type": "Point"' <<<"$geo" | wc -l)
  ((points == 30)) || fail "el GeoJSON trae $points puntos (se esperaban 30)"
  echo "✓ mapa: póster, lista y GeoJSON"

  # Acceso directo al origen: 403.
  if [ -n "${CF_DOMAIN:-}" ]; then
    [[ $(status "https://$CF_DOMAIN/ViajaCol") == 403 ]] || fail "CloudFront directo no responde 403"
    echo "✓ CloudFront protegido"
  fi
  check_function_url "${FUNCTION_URL:-}"
}

smoke_eventos() {
  # Antes del corte (spec 014, quickstart §5): si CloudFront todavía envía las rutas de eventos a web, la
  # zona está publicada pero sin tráfico. Se comprueba la versión en la función y se termina.
  local routed
  routed=$(header_of "$PUBLIC_URL/calendario" x-viajacol-zone)
  if [[ "$routed" != "eventos" ]]; then
    echo "::warning::La zona eventos todavía no recibe tráfico (/calendario responde la zona '${routed:-ninguna}'). Falta activar su reparto en CloudFront."
    if [ -n "${WEB_FUNCTION_NAME:-}" ]; then
      local fn live description
      fn="${WEB_FUNCTION_NAME%-web}-eventos"
      live=$(aws lambda get-alias --function-name "$fn" --name live --query FunctionVersion --output text)
      description=$(aws lambda get-function-configuration --function-name "$fn" --qualifier "$live" --query Description --output text)
      [[ "$description" == "$EXPECTED_VERSION" ]] || fail "el alias live de $fn no tiene el commit $EXPECTED_VERSION ($description)"
      echo "✓ versión $EXPECTED_VERSION publicada en el alias live (versión $live), sin tráfico todavía"
    fi
    return 0
  fi

  check_version
  for path in /calendario /en/calendario /fiestas /en/fiestas /fiestas/carnaval-de-barranquilla /api/fiestas; do
    check_zone "$PUBLIC_URL$path"
  done
  [[ $(status "$PUBLIC_URL/fiestas/carnaval-de-barranquilla") == 200 ]] || fail "la ficha de una fiesta no responde 200"
  [[ $(status "$PUBLIC_URL/en/fiestas/carnaval-de-barranquilla") == 200 ]] || fail "la ficha en inglés no responde 200"
  [[ $(status "$PUBLIC_URL/fiestas/fiesta-que-no-existe") == 404 ]] || fail "una fiesta inexistente no responde 404"
  echo "✓ páginas de eventos en ES/EN, 404 y cabecera de zona"

  security_headers "$PUBLIC_URL/calendario" "el calendario"
  local post
  post=$(curl -fsS --max-time 20 -X POST -H 'content-type: text/plain' --data-binary 'viajacol' "$HEALTH") ||
    fail "el POST por el borde hasta eventos falló"
  [[ "$post" == *'"received":8'* ]] || fail "el POST llegó alterado a eventos ($post)"
  echo "✓ cabeceras de seguridad y POST por el borde"

  # Calendario de fiestas (spec 005): la API lee la tabla de ediciones (también comprueba la tabla, la
  # semilla y el permiso de la función de eventos) y la página se regenera cada hora.
  local festivals_body editions festivals_cache calendar_page asset asset_headers
  festivals_body=$(curl -fsS --max-time 20 "$PUBLIC_URL/api/fiestas") || fail "/api/fiestas no responde 200"
  editions=$(grep -o '"festival":' <<<"$festivals_body" | wc -l)
  ((editions >= 24)) || fail "/api/fiestas trae $editions ediciones (se esperaban 24 o más)"
  festivals_cache=$(curl -sSI --max-time 20 "$PUBLIC_URL/api/fiestas" | tr -d '\r' | tr '[:upper:]' '[:lower:]')
  grep -q '^cache-control:.*s-maxage=3600' <<<"$festivals_cache" || fail "/api/fiestas no tiene caché de CDN"
  calendar_page=$(curl -fsS -D - --max-time 20 "$PUBLIC_URL/calendario") || fail "el calendario no responde 200"
  grep -qi '^cache-control:.*s-maxage=3600' <<<"$calendar_page" || fail "el calendario no se regenera cada hora"
  grep -q 'Fuente de las fechas' <<<"$calendar_page" || fail "el HTML del calendario no trae las tarjetas"
  grep -q 'type="speculationrules"' <<<"$calendar_page" || fail "el calendario no trae las reglas de precarga"
  echo "✓ calendario: ediciones con caché y página dibujada en el servidor"

  # Los scripts de eventos salen de su propio prefijo, desde S3 y con caché inmutable (FR-005).
  asset=$(grep -o '/ViajaCol/eventos-static/_next/static/[^"]*\.js' <<<"$calendar_page" | head -n 1 || true)
  [[ -n "$asset" ]] || fail "el calendario no carga scripts desde /ViajaCol/eventos-static"
  asset_headers=$(curl -sSI --max-time 20 "$ORIGIN$asset" | tr -d '\r' | tr '[:upper:]' '[:lower:]')
  grep -q '^http/[0-9.]* 200' <<<"$asset_headers" || fail "el script $asset no responde 200"
  grep -q '^cache-control:.*immutable' <<<"$asset_headers" || fail "el script $asset no tiene caché inmutable"
  echo "✓ recursos de la zona bajo su prefijo"
  check_zone_fonts "$calendar_page" /ViajaCol/eventos-static

  # Rutas de operación de la zona (spec 014, contracts/api-eventos.md).
  local routes_body
  routes_body=$(curl -fsS --max-time 20 "$PUBLIC_URL/api/eventos/rutas") || fail "/api/eventos/rutas no responde 200"
  grep -q '"zone":"eventos"' <<<"$routes_body" || fail "/api/eventos/rutas no dice su zona"
  grep -q '"route":"/\[locale\]/calendario","kind":"page","mode":"isr"' <<<"$routes_body" ||
    fail "/api/eventos/rutas no trae el calendario como ISR"
  check_rum

  if [ -n "${WEB_FUNCTION_NAME:-}" ]; then
    local url
    url=$(aws lambda get-function-url-config --function-name "${WEB_FUNCTION_NAME%-web}-eventos" --qualifier live \
      --query FunctionUrl --output text 2>/dev/null || true)
    check_function_url "$url"
  fi
}

smoke_guias() {
  # Zona del equipo de guías (spec 015, contracts/zona-guias.md). Se lanza con su reparto activo en el
  # mismo apply (lanzamiento en una sola ejecución), así que no tiene el modo «sin tráfico» de eventos.
  check_version
  local prefix region
  for prefix in "" /en; do
    [[ $(status "$PUBLIC_URL$prefix/guias") == 200 ]] || fail "el índice $prefix/guias no responde 200"
    check_zone "$PUBLIC_URL$prefix/guias"
    for region in andina caribe pacifica orinoquia amazonia insular; do
      [[ $(status "$PUBLIC_URL$prefix/guias/$region") == 200 ]] || fail "la guía $prefix/guias/$region no responde 200"
    done
  done
  check_zone "$PUBLIC_URL/guias/pacifica"
  check_zone "$PUBLIC_URL/en/guias/insular"
  [[ $(status "$PUBLIC_URL/guias/region-que-no-existe") == 404 ]] || fail "una región inexistente no responde 404"
  echo "✓ las 14 páginas de guías en ES/EN, 404 y cabecera de zona"

  security_headers "$PUBLIC_URL/guias" "las guías"
  local post
  post=$(curl -fsS --max-time 20 -X POST -H 'content-type: text/plain' --data-binary 'viajacol' "$HEALTH") ||
    fail "el POST por el borde hasta guías falló"
  [[ "$post" == *'"received":8'* ]] || fail "el POST llegó alterado a guías ($post)"
  echo "✓ cabeceras de seguridad y POST por el borde"

  # Los scripts de guías salen de su prefijo, desde S3 y con caché inmutable, aunque el patrón de páginas
  # `/ViajaCol/guias*` también coincida con `/ViajaCol/guias-static/...` (spec 015, research D-02).
  local guide_page asset asset_headers
  guide_page=$(curl -fsS --max-time 20 "$PUBLIC_URL/guias/pacifica") || fail "la guía del Pacífico no responde 200"
  grep -q 'type="speculationrules"' <<<"$guide_page" || fail "la guía no trae las reglas de precarga"
  asset=$(grep -o '/ViajaCol/guias-static/_next/static/[^"]*\.js' <<<"$guide_page" | head -n 1 || true)
  [[ -n "$asset" ]] || fail "la guía no carga scripts desde /ViajaCol/guias-static"
  asset_headers=$(curl -sSI --max-time 20 "$ORIGIN$asset" | tr -d '\r' | tr '[:upper:]' '[:lower:]')
  grep -q '^http/[0-9.]* 200' <<<"$asset_headers" || fail "el script $asset no responde 200"
  grep -q '^cache-control:.*immutable' <<<"$asset_headers" || fail "el script $asset no tiene caché inmutable"
  echo "✓ recursos de la zona bajo su prefijo y precarga entre zonas"
  check_zone_fonts "$guide_page" /ViajaCol/guias-static

  # Rutas de operación de la zona.
  local routes_body
  routes_body=$(curl -fsS --max-time 20 "$PUBLIC_URL/api/guias/rutas") || fail "/api/guias/rutas no responde 200"
  grep -q '"zone":"guias"' <<<"$routes_body" || fail "/api/guias/rutas no dice su zona"
  grep -q '"route":"/\[locale\]/guias/\[region\]","kind":"page","mode":"static"' <<<"$routes_body" ||
    fail "/api/guias/rutas no trae las guías como estáticas"
  check_rum

  if [ -n "${WEB_FUNCTION_NAME:-}" ]; then
    local url
    url=$(aws lambda get-function-url-config --function-name "${WEB_FUNCTION_NAME%-web}-guias" --qualifier live \
      --query FunctionUrl --output text 2>/dev/null || true)
    check_function_url "$url"
  fi
}

case "$ZONE" in
  web) smoke_web ;;
  eventos) smoke_eventos ;;
  guias) smoke_guias ;;
  *) fail "no hay prueba de humo para la zona $ZONE" ;;
esac
echo "Prueba de humo de la zona $ZONE superada"
