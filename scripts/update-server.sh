#!/usr/bin/env bash
set -euo pipefail

# Sicheres Update-Skript für den AAP-Wiki-Server (Bare-Metal / PM2)
# Sichert data/ + .env.local, zieht neuesten GitHub-Stand, löscht altes .next, baut sauber neu und startet PM2 frisch.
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
BRANCH="$("${GIT_CMD[@]}" rev-parse --abbrev-ref HEAD 2>/dev/null || echo "main")"
"${GIT_CMD[@]}" fetch origin "${BRANCH}"
"${GIT_CMD[@]}" reset --hard "origin/${BRANCH}"

echo "[3/5] Stelle sicher, dass Live-Daten & .env.local erhalten sind..."
mkdir -p "${APP_DIR}/data/uploads"
if [ -d "${BACKUP_DIR}" ]; then
  cp -a "${BACKUP_DIR}/." "${APP_DIR}/data/" 2>/dev/null || true
  if [ -f "${BACKUP_DIR}/.env.local" ]; then
    cp -a "${BACKUP_DIR}/.env.local" "${APP_DIR}/.env.local"
  fi
fi

echo "[4/5] Räume altes .next auf, installiere Pakete & baue Next.js sauber neu..."
if [ -t 1 ] && command -v pm2 >/dev/null 2>&1; then
  pm2 stop aapwiki >/dev/null 2>&1 || true
fi
rm -rf "${APP_DIR}/.next"
npm install --no-audit --no-fund
NEXT_STANDALONE=false npm run build

echo "[5/5] Starte Wiki-Prozess sauber über PM2 neu..."
if command -v pm2 >/dev/null 2>&1; then
  pm2 delete aapwiki >/dev/null 2>&1 || true
  pm2 start npm --name aapwiki --cwd "${APP_DIR}" -- start
  pm2 save
else
  echo "Hinweis: PM2 nicht gefunden - bitte Server-Prozess manuell mit 'npm start' neu starten."
fi

echo "Fertig! Aktiver Commit: $("${GIT_CMD[@]}" rev-parse --short HEAD) | Backup: ${BACKUP_DIR}"
