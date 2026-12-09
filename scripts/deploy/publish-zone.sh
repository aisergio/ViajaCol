#!/usr/bin/env bash
# Publica dist/<zona> en su zona (spec 014), en este orden para no romper a nadie a mitad de camino:
#   1. estáticos en S3 (solo se agregan: las páginas viejas siguen encontrando sus archivos);
#   2. código nuevo y versión publicada de la función de la zona (con el commit en la descripción);
#   3. alias live a la versión nueva (el cambio de tráfico es atómico y solo de esta zona);
#   4. invalidación en CloudFront de las rutas de la zona.
# Requiere credenciales de AWS: el rol del runner de CodeBuild o, en local, `aws login`.
#
# Uso: bash scripts/deploy/publish-zone.sh <zona>
set -euo pipefail

ZONE="${1:?Uso: publish-zone.sh <zona>}"
: "${STATIC_BUCKET:?Falta STATIC_BUCKET}" "${ARTIFACTS_BUCKET:?Falta ARTIFACTS_BUCKET}"
: "${WEB_FUNCTION_NAME:?Falta WEB_FUNCTION_NAME}" "${DISTRIBUTION_ID:?Falta DISTRIBUTION_ID}"
export AWS_REGION="${AWS_REGION:-us-east-2}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DIST="${DIST:-dist/$ZONE}"
# Una función por zona con el mismo prefijo: viajacol-web → viajacol-eventos (sin secretos nuevos).
FUNCTION_NAME="${WEB_FUNCTION_NAME%-web}-$ZONE"
COMMIT="$(cat "$DIST/VERSION")"
# Sin sustitución de procesos: el runner de CodeBuild corre en Lambda, que no tiene /dev/fd. La asignación
# aparte también hace fallar el script (set -e) si zone-info falla.
INVALIDATION="$(node "$ROOT/scripts/deploy/zone-info.mjs" "$ZONE" invalidation)"
mapfile -t PATHS <<<"$INVALIDATION"

echo "::group::$ZONE · 1. Estáticos"
# El CLI adivina el Content-Type con la tabla de Python, que no trae .webp ni .woff2: esos dos tipos se
# suben aparte, con el tipo explícito.
CACHE="public, max-age=31536000, immutable"
aws s3 sync "$DIST/static/" "s3://$STATIC_BUCKET/" --exclude '*.webp' --exclude '*.woff2' \
  --cache-control "$CACHE" --only-show-errors
aws s3 sync "$DIST/static/" "s3://$STATIC_BUCKET/" --exclude '*' --include '*.webp' \
  --content-type image/webp --cache-control "$CACHE" --only-show-errors
aws s3 sync "$DIST/static/" "s3://$STATIC_BUCKET/" --exclude '*' --include '*.woff2' \
  --content-type font/woff2 --cache-control "$CACHE" --only-show-errors
echo "::endgroup::"

echo "::group::$ZONE · 2. Código y versión"
KEY="$ZONE/$COMMIT.zip"
aws s3 cp "$DIST/lambda.zip" "s3://$ARTIFACTS_BUCKET/$KEY" --only-show-errors
aws lambda update-function-code --function-name "$FUNCTION_NAME" \
  --s3-bucket "$ARTIFACTS_BUCKET" --s3-key "$KEY" --query LastUpdateStatus --output text
aws lambda wait function-updated-v2 --function-name "$FUNCTION_NAME"
NEW=$(aws lambda publish-version --function-name "$FUNCTION_NAME" --description "$COMMIT" --query Version --output text)
echo "::endgroup::"

echo "::group::$ZONE · 3. Alias live"
OLD=$(aws lambda get-alias --function-name "$FUNCTION_NAME" --name live --query FunctionVersion --output text)
aws lambda update-alias --function-name "$FUNCTION_NAME" --name live --function-version "$NEW" \
  --query FunctionVersion --output text
echo "::endgroup::"

echo "::group::$ZONE · 4. Invalidación de CloudFront (${PATHS[*]})"
INVALIDATION=$(aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION_ID" \
  --paths "${PATHS[@]}" --query Invalidation.Id --output text)
aws cloudfront wait invalidation-completed --distribution-id "$DISTRIBUTION_ID" --id "$INVALIDATION"
echo "::endgroup::"

echo "Zona $ZONE: publicada la versión $NEW de $FUNCTION_NAME (antes: $OLD) con el commit $COMMIT"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  {
    echo "### Publicación de la zona $ZONE"
    echo ""
    echo "| Dato | Valor |"
    echo "|---|---|"
    echo "| Commit | \`$COMMIT\` |"
    echo "| Versión de Lambda | $NEW (antes: $OLD) |"
    echo "| Restaurar | Acciones → Despliegue → «restaurar», zona \`$ZONE\`, versión $OLD |"
  } >> "$GITHUB_STEP_SUMMARY"
fi
