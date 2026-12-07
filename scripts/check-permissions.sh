#!/usr/bin/env bash
set -u

# Diagnose-Skript für AAP Wiki Speicher- & Schreibrechte in Docker
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${APP_DIR}"

echo "=========================================================="
echo "      AAP WIKI - DOCKER & SPEICHER-DIAGNOSE"
echo "=========================================================="
echo ""

echo "--- 1. Host-System (ausführender Benutzer) ---"
echo "Host-Benutzer: $(whoami) (UID=$(id -u), GID=$(id -g))"
echo "Host-Pfad:     ${APP_DIR}/data"
if [ -d "${APP_DIR}/data" ]; then
  ls -ld "${APP_DIR}/data"
else
  echo "[FEHLER] Ordner '${APP_DIR}/data' existiert auf dem Host noch nicht!"
fi
if [ -d "${APP_DIR}/data/uploads" ]; then
  ls -ld "${APP_DIR}/data/uploads"
else
  echo "[WARNUNG] Ordner '${APP_DIR}/data/uploads' existiert auf dem Host noch nicht!"
fi

echo ""
echo "--- 2. Docker-Container Status ---"
CONTAINER_CMD=""
if docker compose version >/dev/null 2>&1; then
  CONTAINER_CMD="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
  CONTAINER_CMD="docker-compose"
fi

if [ -z "${CONTAINER_CMD}" ]; then
  echo "[FEHLER] Weder 'docker compose' noch 'docker-compose' installiert."
  exit 1
fi

CONTAINER_RUNNING="$(${CONTAINER_CMD} ps -q aap-wiki 2>/dev/null || true)"
if [ -z "${CONTAINER_RUNNING}" ]; then
  echo "[FEHLER] Container 'aap-wiki' laeuft derzeit nicht!"
  echo "Starte ihn mit: ${CONTAINER_CMD} up -d"
  exit 1
fi
echo "[OK] Container 'aap-wiki' laeuft (ID: ${CONTAINER_RUNNING})"

echo ""
echo "--- 3. Analyse INNERHALB des Containers ---"
${CONTAINER_CMD} exec aap-wiki sh -c '
  echo "Container-Prozess laeuft als: $(whoami 2>/dev/null || echo user) (UID=$(id -u), GID=$(id -g))"
  echo ""
  echo "Rechte im Container:"
  ls -ld /app/data 2>&1
  ls -ld /app/data/uploads 2>&1
  echo ""
  echo "Mount-Optionen (ro = read-only):"
  mount | grep " /app/data " || mount | grep " /app " || echo "Kein separater Mount gefunden."
  echo ""
  echo "--- 4. Schreibtest in /app/data/uploads/ ---"
  if [ ! -d /app/data/uploads ]; then
    echo ">> FEHLER: /app/data/uploads existiert nicht im Container!"
    echo ">> Ursache: Ordner wurde auf dem Host nicht angelegt oder /app/data gehoert root."
  elif touch /app/data/uploads/.perm_test 2>/dev/null; then
    rm -f /app/data/uploads/.perm_test
    echo ">> ERFOLG: Container kann problemlos in /app/data/uploads/ schreiben! <<"
  else
    echo ">> FEHLER BEIM SCHREIBEN: <<"
    touch /app/data/uploads/.perm_test 2>&1
    echo ""
    DATA_OWNER=$(stat -c "%u:%g" /app/data 2>/dev/null || ls -ld /app/data | awk "{print \$3\":\"\$4}")
    UPLOADS_OWNER=$(stat -c "%u:%g" /app/data/uploads 2>/dev/null || ls -ld /app/data/uploads | awk "{print \$3\":\"\$4}")
    echo ">> Diagnose:"
    echo "   - Container-UID: $(id -u)"
    echo "   - /app/data Besitzer: ${DATA_OWNER}"
    echo "   - /app/data/uploads Besitzer: ${UPLOADS_OWNER}"
    echo ">> Loesung auf dem Host:"
    echo "   sudo chown -R $(id -u):$(id -g) data"
    echo "   sudo chmod -R 775 data"
  fi
'
echo ""
echo "=========================================================="
