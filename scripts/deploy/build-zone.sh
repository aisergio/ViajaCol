#!/usr/bin/env bash
# Compila una zona en modo standalone y arma lo que se publica (spec 014):
#   dist/<zona>/lambda.zip   servidor Next.js + node_modules trazados + run.sh (para Lambda)
#   dist/<zona>/static/      recursos con hash bajo la ruta pública de la zona (para S3); web agrega las fotos
#   dist/<zona>/VERSION      commit compilado (lo devuelve la ruta de salud de la zona)
# Corre en Linux: la salida standalone usa enlaces simbólicos y sharp necesita binarios linux-arm64.
#
# Uso: bash scripts/deploy/build-zone.sh <zona>
set -euo pipefail

ZONE="${1:?Uso: build-zone.sh <zona>}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
INFO="$ROOT/scripts/deploy/zone-info.mjs"
APP_DIR="$(node "$INFO" "$ZONE" app)"
STATIC_KEY="$(node "$INFO" "$ZONE" static)"
APP="$ROOT/$APP_DIR"
OUT="$ROOT/dist/$ZONE"

export APP_VERSION="${APP_VERSION:-$(git -C "$ROOT" rev-parse HEAD)}"
export NEXT_OUTPUT=standalone
export NEXT_TELEMETRY_DISABLED=1

rm -rf "$OUT" "$APP/.next"
mkdir -p "$OUT/lambda" "$OUT/static/$STATIC_KEY/_next"

npm run build --workspace "@viajacol/$ZONE"

# 1) Servidor
cp -a "$APP/.next/standalone/." "$OUT/lambda/"
test -f "$OUT/lambda/$APP_DIR/server.js" || {
  echo "::error::No se encontró $APP_DIR/server.js en la salida standalone"
  exit 1
}
# JavaScript por ruta para «Cómo está hecho» (spec 011, research D-03): la salida standalone no lo trae.
if [ -f "$APP/.next/diagnostics/route-bundle-stats.json" ]; then
  mkdir -p "$OUT/lambda/$APP_DIR/.next/diagnostics"
  cp "$APP/.next/diagnostics/route-bundle-stats.json" "$OUT/lambda/$APP_DIR/.next/diagnostics/"
fi
# La salida standalone ya trae public (el build traza los archivos que lee): se copia el contenido y no
# la carpeta, que quedaba anidada en public/public.
if [ -d "$APP/public" ]; then
  mkdir -p "$OUT/lambda/$APP_DIR/public"
  cp -a "$APP/public/." "$OUT/lambda/$APP_DIR/public/"
fi
# Las fotos del catálogo se sirven desde S3 (spec 004, D-02): no viajan en el paquete de Lambda.
rm -rf "$OUT/lambda/$APP_DIR/public/media"
rm -rf "$OUT/lambda/$APP_DIR/.next/cache"
ln -s /tmp/next-cache "$OUT/lambda/$APP_DIR/.next/cache"
# run.sh arranca la app de esta zona.
sed "s#__APP_DIR__#$APP_DIR#" "$ROOT/scripts/deploy/lambda/run.sh" > "$OUT/lambda/run.sh"
chmod 0755 "$OUT/lambda/run.sh"

# Lambda rechaza un paquete de 250 MiB o más descomprimido: se mide aquí para que falle el paquete del
# PR y no la publicación.
UNZIPPED_BYTES=$(find "$OUT/lambda" -type f -printf '%s\n' | awk '{ s += $1 } END { print s + 0 }')
LAMBDA_LIMIT=262144000
echo "Descomprimido: $((UNZIPPED_BYTES / 1024 / 1024)) MiB (límite de Lambda: 250 MiB)"
if ((UNZIPPED_BYTES >= LAMBDA_LIMIT)); then
  echo "::error::El paquete de $ZONE pesa $((UNZIPPED_BYTES / 1024 / 1024)) MiB descomprimido y el límite es 250 MiB"
  exit 1
elif ((UNZIPPED_BYTES >= LAMBDA_LIMIT * 9 / 10)); then
  echo "::warning::El paquete de $ZONE ya pesa $((UNZIPPED_BYTES / 1024 / 1024)) MiB de 250 MiB descomprimido"
fi
(cd "$OUT/lambda" && zip -qry -X "$OUT/lambda.zip" .)
rm -rf "$OUT/lambda"

# 2) Recursos con hash (bajo el prefijo de la zona) y, en web, las fotos del catálogo.
cp -a "$APP/.next/static" "$OUT/static/$STATIC_KEY/_next/static"
if [ -d "$APP/public/media" ]; then cp -a "$APP/public/media" "$OUT/static/ViajaCol/media"; fi

echo "$APP_VERSION" > "$OUT/VERSION"

ZIP_BYTES=$(stat -c %s "$OUT/lambda.zip")
STATIC_FILES=$(find "$OUT/static" -type f | wc -l)
echo "Zona $ZONE · paquete: $((ZIP_BYTES / 1024 / 1024)) MiB ($((UNZIPPED_BYTES / 1024 / 1024)) MiB descomprimido) · estáticos: $STATIC_FILES archivos · commit $APP_VERSION"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  {
    echo "### Paquete de la zona $ZONE"
    echo ""
    echo "| Dato | Valor |"
    echo "|---|---|"
    echo "| Commit | \`$APP_VERSION\` |"
    echo "| Zip | $((ZIP_BYTES / 1024)) KiB |"
    echo "| Descomprimido | $((UNZIPPED_BYTES / 1024 / 1024)) MiB (límite de Lambda: 250 MiB) |"
    echo "| Estáticos | $STATIC_FILES archivos bajo \`/$STATIC_KEY\` |"
  } >> "$GITHUB_STEP_SUMMARY"
fi
