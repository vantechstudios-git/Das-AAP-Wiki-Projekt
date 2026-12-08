#!/usr/bin/env bash
set -euo pipefail

# Sicheres & transparentes Update-Skript für AAP Wiki (Server ohne Docker)
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_ROOT="${APP_DIR}/../aap-wiki-backups"
STAMP="$(date +%Y-%m-%d_%H-%M-%S)"
BACKUP_DIR="${BACKUP_ROOT}/data-${STAMP}"
START_TIME=$(date +%s)

log() {
  echo -e "\033[1;34m[$(date +%T)]\033[0m \033[1m$*\033[0m"
}
success() {
  echo -e "\033[1;32m[$(date +%T)] ✔ $*\033[0m"
}
warn() {
  echo -e "\033[1;33m[$(date +%T)] ⚠ $*\033[0m"
}
error() {
  echo -e "\033[1;31m[$(date +%T)] ✖ $*\033[0m"
}

cd "${APP_DIR}"

log "=================================================="
log "   AAP WIKI - SERVER UPDATE (NATIVE NODE / PM2)   "
log "=================================================="

# 1. Sicherung
log "[1/5] Erstelle Backup der Live-Datenbank & Accounts..."
mkdir -p "${BACKUP_DIR}"
BACKED_COUNT=0
if [ -d "${APP_DIR}/data" ]; then
  cp -a "${APP_DIR}/data/." "${BACKUP_DIR}/"
  BACKED_COUNT=$(find "${APP_DIR}/data" -type f | wc -l || echo "0")
fi
if [ -f "${APP_DIR}/.env.local" ]; then
  cp -a "${APP_DIR}/.env.local" "${BACKUP_DIR}/.env.local"
  log "  → .env.local gesichert"
fi
success "Backup erfolgreich: ${BACKED_COUNT} Dateien nach ${BACKUP_DIR} kopiert."

# 2. Git Status & Update
log "[2/5] Prüfe Git-Status und hole Code von GitHub..."
GIT_CMD=(git -c "safe.directory=${APP_DIR}" -c "core.fileMode=false")
BRANCH="$("${GIT_CMD[@]}" rev-parse --abbrev-ref HEAD 2>/dev/null || echo "main")"
OLD_COMMIT="$("${GIT_CMD[@]}" rev-parse --short HEAD 2>/dev/null || echo "unbekannt")"
log "  Branch: ${BRANCH} (Aktueller Stand: ${OLD_COMMIT})"

log "  Hole Änderungen mit 'git fetch origin ${BRANCH}'..."
"${GIT_CMD[@]}" fetch origin "${BRANCH}"
NEW_REMOTE_COMMIT="$("${GIT_CMD[@]}" rev-parse --short "origin/${BRANCH}")"

log "  Aktualisiere lokalen Arbeitsbaum auf origin/${BRANCH} (${NEW_REMOTE_COMMIT})..."
"${GIT_CMD[@]}" reset --hard "origin/${BRANCH}"
NEW_COMMIT="$("${GIT_CMD[@]}" rev-parse --short HEAD)"
LATEST_LOG="$("${GIT_CMD[@]}" log -1 --pretty=format:'%s (%an)' HEAD)"
success "Code aktualisiert: ${OLD_COMMIT} → ${NEW_COMMIT}: \"${LATEST_LOG}\""

# 3. Datenbestand zurücksichern
log "[3/5] Verifiziere Live-Datenbestand (wiki-db, uploads, accounts)..."
mkdir -p "${APP_DIR}/data/uploads"
if [ -d "${BACKUP_DIR}" ]; then
  for item in wiki-db.json media-index.json kollektiv-auth.json .session-secret uploads; do
    if [ -e "${BACKUP_DIR}/${item}" ] && [ ! -e "${APP_DIR}/data/${item}" ]; then
      cp -a "${BACKUP_DIR}/${item}" "${APP_DIR}/data/${item}"
      log "  → ${item} aus Backup wiederhergestellt"
    fi
  done
  if [ -f "${BACKUP_DIR}/.env.local" ] && [ ! -f "${APP_DIR}/.env.local" ]; then
    cp -a "${BACKUP_DIR}/.env.local" "${APP_DIR}/.env.local"
    log "  → .env.local wiederhergestellt"
  fi
fi
touch -a "${APP_DIR}/.env.local"

# 4. Installieren & Bauen
log "[4/5] Installiere Pakete und baue Next.js..."
log "  Ausführen: npm install --no-audit --no-fund"
npm install --no-audit --no-fund
log "  Ausführen: npm run build"
npm run build
success "Next.js Build erfolgreich abgeschlossen."

# 5. Neustart & Healthcheck
log "[5/5] Starte Server-Prozess..."
if command -v pm2 >/dev/null 2>&1; then
  log "  PM2 erkannt. Starte / restarte aapwiki..."
  if pm2 describe aapwiki >/dev/null 2>&1; then
    pm2 restart aapwiki
  else
    pm2 start npm --name aapwiki -- start
  fi
  pm2 save
  success "PM2-Prozess erfolgreich aktualisiert."
else
  warn "PM2 nicht installiert. Bitte starte den Node-Prozess manuell (z. B. 'npm run start')."
fi

END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))
log "=================================================="
success "Update erfolgreich in ${DURATION} Sekunden beendet!"
log "Backup liegt sicher unter: ${BACKUP_DIR}"
log "=================================================="