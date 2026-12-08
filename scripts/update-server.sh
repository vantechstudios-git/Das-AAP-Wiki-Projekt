#!/usr/bin/env bash
set -euo pipefail

# Sicheres Update-Skript für den AAP-Wiki-Server (ohne Verlust von data/, Uploads oder Passwörtern)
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
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
git pull --ff-only origin "${BRANCH}"

echo "[3/5] Stelle sicher, dass Live-Daten & .env.local erhalten sind..."
mkdir -p "${APP_DIR}/data"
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

echo "[4/5] Installiere Pakete & baue Next.js neu..."
npm install --no-audit --no-fund
npm run build

echo "[5/5] Starte Wiki-Prozess über PM2 neu..."
if command -v pm2 >/dev/null 2>&1; then
  if pm2 describe aapwiki >/dev/null 2>&1; then
    pm2 restart aapwiki
  else
    pm2 start npm --name aapwiki -- start
  fi
  pm2 save
else
  echo "Hinweis: PM2 nicht gefunden - bitte Server-Prozess manuell neu starten."
fi

echo "Fertig! Backup liegt weiterhin unter: ${BACKUP_DIR}"
