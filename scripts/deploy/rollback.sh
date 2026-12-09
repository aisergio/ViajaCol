#!/usr/bin/env bash
# Restaura el alias live de una zona a una versión ya publicada, sin recompilar (spec 003 US3; spec 014
# FR-018). Sin TARGET_VERSION usa la versión inmediatamente anterior a la actual. Los estáticos de esa
# versión siguen en S3 (FR-005) y las demás zonas no cambian.
#
# Uso: bash scripts/deploy/rollback.sh <zona>
set -euo pipefail

ZONE="${1:?Uso: rollback.sh <zona>}"
: "${WEB_FUNCTION_NAME:?Falta WEB_FUNCTION_NAME}" "${DISTRIBUTION_ID:?Falta DISTRIBUTION_ID}"
export AWS_REGION="${AWS_REGION:-us-east-2}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
FUNCTION_NAME="${WEB_FUNCTION_NAME%-web}-$ZONE"
# Sin sustitución de procesos: el runner de CodeBuild corre en Lambda, que no tiene /dev/fd.
INVALIDATION="$(node "$ROOT/scripts/deploy/zone-info.mjs" "$ZONE" invalidation)"
mapfile -t PATHS <<<"$INVALIDATION"
START=$(date +%s)

CURRENT=$(aws lambda get-alias --function-name "$FUNCTION_NAME" --name live --query FunctionVersion --output text)
TARGET="${TARGET_VERSION:-}"
if [ -z "$TARGET" ]; then
  TARGET=$(aws lambda list-versions-by-function --function-name "$FUNCTION_NAME" \
    --query "Versions[?Version!='\$LATEST'].Version" --output text |
    tr '\t' '\n' | sort -n | awk -v current="$CURRENT" '$1 < current' | tail -n 1)
fi
if ! [[ "$TARGET" =~ ^[0-9]+$ ]]; then
  echo "::error::No hay una versión válida para restaurar en $ZONE (actual: $CURRENT, pedida: ${TARGET:-ninguna})"
  exit 1
fi

COMMIT=$(aws lambda get-function-configuration --function-name "$FUNCTION_NAME" --qualifier "$TARGET" \
  --query Description --output text)
aws lambda update-alias --function-name "$FUNCTION_NAME" --name live --function-version "$TARGET" \
  --query FunctionVersion --output text
echo "Zona $ZONE · alias live: $CURRENT → $TARGET (commit $COMMIT) en $(($(date +%s) - START)) s"

INVALIDATION=$(aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION_ID" \
  --paths "${PATHS[@]}" --query Invalidation.Id --output text)
aws cloudfront wait invalidation-completed --distribution-id "$DISTRIBUTION_ID" --id "$INVALIDATION"
echo "Zona $ZONE restaurada y caché invalidada en $(($(date +%s) - START)) s"

# deploy-zones.sh lee aquí el commit restaurado y se lo pasa a la prueba de humo de la zona.
if [ -n "${COMMIT_FILE:-}" ]; then echo "$COMMIT" >"$COMMIT_FILE"; fi
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  echo "### Restauración de la zona $ZONE: versión $CURRENT → $TARGET (commit \`$COMMIT\`)" >> "$GITHUB_STEP_SUMMARY"
fi
