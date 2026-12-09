#!/usr/bin/env bash
# Publica o restaura las zonas de una ejecución una tras otra, en el único runner de CodeBuild de la
# ejecución (spec 014, FR-019 y FR-021). Un runner por ejecución nunca llega a la cuota de la cuenta
# («Concurrently running builds for ARM Lambda/2GB» = 2). Con cómputo Lambda, CodeBuild no deja builds en
# cola: al aviso de un runner de más le responde 400, GitHub no lo reenvía y ese job se queda en cola sin
# runner. Con una matriz, GitHub avisa de todos sus jobs al crearla, también con max-parallel (spec 015,
# evidencia).
#
# - Orden: el de la lista, que es el del mapa de zonas. Web va primero porque ofrece servicios a las otras
#   zonas (el asistente).
# - Cada zona pasa por su prueba de humo. Si una zona falla, las demás siguen y el script termina con
#   error (FR-021). El resumen dice qué pasó en cada zona.
# - Tiempo: el runner vive 15 minutos (cómputo Lambda). Cada zona recibe una parte igual de ZONES_BUDGET
#   (720 s por defecto), para que una zona colgada no deje sin tiempo a las demás.
#
# Uso: bash scripts/deploy/deploy-zones.sh <publicar|restaurar> '<zonas en JSON>'
#   publicar:  COMMIT y los paquetes en dist/<zona>, más las variables de publish-zone.sh y smoke.sh.
#   restaurar: TARGET_VERSION (opcional), más las variables de rollback.sh y smoke.sh.
#   WEB_FUNCTION_URL llega a la prueba de humo de web como FUNCTION_URL (las otras zonas leen la suya).
set -uo pipefail

ACTION="${1:-}"
ZONES_JSON="${2:-}"
case "$ACTION" in
  publicar) NOUN="publicación" DONE="publicada" ;;
  restaurar) NOUN="restauración" DONE="restaurada" ;;
  *)
    echo "::error::Uso: deploy-zones.sh <publicar|restaurar> '<zonas en JSON>'"
    exit 2
    ;;
esac
SCRIPTS="${DEPLOY_SCRIPTS_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)}"
BUDGET="${ZONES_BUDGET:-720}"
if ! [[ "$BUDGET" =~ ^[0-9]+$ ]]; then
  echo "::error::ZONES_BUDGET debe ser un número de segundos ($BUDGET)"
  exit 2
fi
if [ "$ACTION" = publicar ] && [ -z "${COMMIT:-}" ]; then
  echo "::error::Falta COMMIT, el commit de los paquetes"
  exit 2
fi
# Repetir el job repite todas las zonas, y reutiliza la aprobación del primer intento. Al publicar no
# cambia nada en las zonas que ya estaban bien (el mismo paquete da la misma versión de Lambda). Sin
# versión, una restauración repetida movería una versión más atrás a las zonas que ya se restauraron.
if [ "$ACTION" = restaurar ] && [ -z "${TARGET_VERSION:-}" ] && [ "${GITHUB_RUN_ATTEMPT:-1}" != 1 ]; then
  echo "::error::No se repite una restauración sin versión: movería otra vez el alias de las zonas que ya se restauraron. Lanza una restauración nueva con la zona y la versión."
  exit 2
fi

# Sin sustitución de procesos: el runner de CodeBuild corre en Lambda, que no tiene /dev/fd.
if ! ZONES_TEXT="$(node -e '
  const zones = JSON.parse(process.argv[1]);
  const valid = Array.isArray(zones) && zones.every((zone) => /^[a-z][a-z0-9-]*$/.test(zone));
  if (!valid) process.exit(1);
  console.log(zones.join("\n"));
' "$ZONES_JSON" 2>/dev/null)"; then
  echo "::error::La lista de zonas no es un arreglo JSON de nombres de zona: ${ZONES_JSON:-(vacía)}"
  exit 2
fi
if [ -z "$ZONES_TEXT" ]; then
  echo "No hay zonas para la $NOUN."
  exit 0
fi
mapfile -t ZONES <<<"$ZONES_TEXT"
TOTAL=${#ZONES[@]}
PER_ZONE=$((BUDGET / TOTAL))
if ((PER_ZONE < 120)); then
  echo "::warning::Cada zona tiene solo $PER_ZONE s del runner. Con tantas zonas conviene repartirlas en varias ejecuciones."
fi

# Corre un comando con un límite en segundos (124 o 137: se acabó el tiempo). timeout corre el comando en
# su propio grupo de procesos y, al vencer, también detiene a sus hijos (el CLI de AWS, curl).
with_limit() {
  local seconds="$1"
  shift
  ((seconds > 0)) || return 124
  if command -v timeout >/dev/null 2>&1; then
    timeout --kill-after=10 "$seconds" "$@"
  else
    "$@"
  fi
}
timed_out() { [ "$1" -eq 124 ] || [ "$1" -eq 137 ]; }

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
ROWS=()
FAILED=()
START_ALL=$(date +%s)
INDEX=0

for ZONE in "${ZONES[@]}"; do
  INDEX=$((INDEX + 1))
  START=$(date +%s)
  DEADLINE=$((START + PER_ZONE))
  echo "━━ Zona $ZONE ($INDEX de $TOTAL): $NOUN y prueba de humo, con $PER_ZONE s como máximo"

  if [ "$ACTION" = publicar ]; then
    with_limit $((DEADLINE - $(date +%s))) bash "$SCRIPTS/publish-zone.sh" "$ZONE"
    STEP=$?
    EXPECTED="$COMMIT"
  else
    # rollback.sh deja en este archivo el commit de la versión restaurada, para la prueba de humo.
    export COMMIT_FILE="$WORK/$ZONE.commit"
    with_limit $((DEADLINE - $(date +%s))) bash "$SCRIPTS/rollback.sh" "$ZONE"
    STEP=$?
    EXPECTED="$(cat "$COMMIT_FILE" 2>/dev/null || true)"
  fi

  SMOKE=0
  if ((STEP == 0)); then
    export EXPECTED_VERSION="$EXPECTED"
    # Solo la URL de función de web es un secreto del repositorio; smoke.sh lee de AWS la de las demás.
    if [ "$ZONE" = web ]; then export FUNCTION_URL="${WEB_FUNCTION_URL:-}"; else export FUNCTION_URL=""; fi
    with_limit $((DEADLINE - $(date +%s))) bash "$SCRIPTS/smoke.sh" "$ZONE"
    SMOKE=$?
  fi

  if ((STEP != 0)); then
    if timed_out "$STEP"; then RESULT="⏱️ sin tiempo en la $NOUN"; else RESULT="❌ falló la $NOUN"; fi
  elif ((SMOKE != 0)); then
    if timed_out "$SMOKE"; then RESULT="⏱️ sin tiempo en la prueba de humo"; else RESULT="❌ falló la prueba de humo"; fi
  else
    RESULT="✅ $DONE, con la prueba de humo superada"
  fi
  if ((STEP != 0 || SMOKE != 0)); then
    FAILED+=("$ZONE")
    echo "::error::Zona $ZONE: ${RESULT#* }. Las demás zonas siguen (FR-021)."
  fi
  ROWS+=("| $ZONE | $RESULT | $(($(date +%s) - START)) s |")
done

SUMMARY="### Zonas de la ejecución ($NOUN, una tras otra en un solo runner)

| Zona | Resultado | Tiempo |
|---|---|---|
$(printf '%s\n' "${ROWS[@]}")"
echo "$SUMMARY"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then printf '\n%s\n' "$SUMMARY" >>"$GITHUB_STEP_SUMMARY"; fi

if ((${#FAILED[@]} > 0)); then
  echo "::error::Zonas con fallas: ${FAILED[*]}"
  exit 1
fi
echo "Las $TOTAL zonas terminaron su $NOUN en $(($(date +%s) - START_ALL)) s"
