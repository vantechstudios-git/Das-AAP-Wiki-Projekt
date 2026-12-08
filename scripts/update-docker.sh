#!/usr/bin/env bash
set -euo pipefail

# Sicheres Update-Skript fuer den lokalen AAP-Wiki-Server (ohne Container-Start)
# Bewahrt ./data (wiki-db.json, media-index.json, kollektiv-auth.json, .session-secret, uploads/) und .env.local
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_ROOT="${APP_DIR}/../aap-wiki-backups"
STAMP="$(date +%Y-%m-%d_%H-%M-%S)"
BACKUP_DIR="${BACKUP_ROOT}/data-${STAMP}"

cd "${APP_DIR}"

echo "[1/3] Sichere Wiki-Datenbank, Uploads & Accounts nach ${BACKUP_DIR}..."
mkdir -p "${BACKUP_DIR}"
if [ -d "${APP_DIR}/data" ]; then
  cp -a "${APP_DIR}/data/." "${BACKUP_DIR}/"
fi
if [ -f "${APP_DIR}/.env.local" ]; then
  cp -a "${APP_DIR}/.env.local" "${BACKUP_DIR}/.env.local"
fi

echo "[2/3] Hole neuesten Code von GitHub..."
GIT_CMD=(git -c "safe.directory=${APP_DIR}" -c "core.fileMode=false")
BRANCH="$("${GIT_CMD[@]}" rev-parse --abbrev-ref HEAD)"
"${GIT_CMD[@]}" fetch origin "${BRANCH}"
"${GIT_CMD[@]}" reset --hard "origin/${BRANCH}"

echo "[3/3] Stelle sicher, dass Live-Daten & .env.local vorhanden sind..."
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

echo "Fertig! Code wurde aktualisiert (kein Container gestartet)."
echo "Backup liegt unter: ${BACKUP_DIR}"
