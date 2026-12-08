#!/usr/bin/env bash
set -euo pipefail

# Sicheres Docker-Update-Skript fuer den lokalen AAP-Wiki-Server
# Bewahrt ./data (wiki-db.json, media-index.json, kollektiv-auth.json, .session-secret, uploads/) und .env.local
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_ROOT="${APP_DIR}/../aap-wiki-backups"
STAMP="$(date +%Y-%m-%d_%H-%M-%S)"
BACKUP_DIR="${BACKUP_ROOT}/data-${STAMP}"

cd "${APP_DIR}"

echo "[1/5] Sichere Wiki-Datenbank, Uploads & Accounts nach ${BACKUP_DIR}..."
mkdir -p "${BACKUP_DIR}"
if [ -d "${APP_DIR}/data" ]; then
  cp -a "${APP_DIR}/data/." "${BACKUP_DIR}/"
fi
if [ -f "${APP_DIR}/.env.local" ]; then
  cp -a "${APP_DIR}/.env.local" "${BACKUP_DIR}/.env.local"
fi

echo "[2/5] Hole neuesten Code von GitHub..."
GIT_CMD=(git -c "safe.directory=${APP_DIR}" -c "core.fileMode=false")
BRANCH="$("${GIT_CMD[@]}" rev-parse --abbrev-ref HEAD)"
"${GIT_CMD[@]}" fetch origin "${BRANCH}"
"${GIT_CMD[@]}" reset --hard "origin/${BRANCH}"

echo "[3/5] Stelle sicher, dass Live-Daten & .env.local vorhanden sind..."
mkdir -p "${APP_DIR}/data/uploads"
if [ -d "${BACKUP_DIR}" ]; then
  for item in wiki-db.json media-index.json kollektiv-auth.json .session-secret uploads; do
    if [ -e "${BACKUP_DIR}/${item}" ] && [ ! -e "${APP_DIR}/data/${item}" ]; then
      cp -a "${BACKUP_DIR}/${item}" "${APP_DIR}/data/${item}"
    fi
  done
  if [ -f "${BACKUP_DIR}/.env.local" ] && [ ! -f "${APP_DIR}/.env.local" ]; then
    cp -a "${BACKUP_DIR}/.env.local" "${APP_DIR}/.env.local"
  fi
fi
touch -a "${APP_DIR}/.env.local"

echo "[4/5] Baue Docker-Image neu und starte Container..."
ENV_ARGS=()
if [ -s "${APP_DIR}/.env.local" ]; then
  ENV_ARGS=(--env-file "${APP_DIR}/.env.local")
fi

if docker compose version >/dev/null 2>&1; then
  docker compose "${ENV_ARGS[@]}" up -d --build --remove-orphans
elif command -v docker-compose >/dev/null 2>&1; then
  docker-compose "${ENV_ARGS[@]}" up -d --build --remove-orphans
else
  echo "Fehler: Weder 'docker compose' noch 'docker-compose' gefunden."
  exit 1
fi

echo "[5/5] Raeume ungenutzte alte Docker-Images auf..."
docker image prune -f >/dev/null 2>&1 || true

echo "Fertig! AAP Wiki laeuft im Docker-Container auf Port 3000."
echo "Backup liegt unter: ${BACKUP_DIR}"
