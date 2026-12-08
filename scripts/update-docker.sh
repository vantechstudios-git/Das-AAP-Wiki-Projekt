#!/usr/bin/env bash
if [ -z "${BASH_VERSION:-}" ]; then
  exec bash "$0" "$@"
fi
set -euo pipefail

# Sicheres Update-Skript für AAP Wiki (Nur Docker Image Build)
# Baut das Docker-Image mit neuestem Code neu, Container-Neustart erfolgt separat grafisch.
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
log "   AAP WIKI - DOCKER UPDATE & BUILD PIPELINE      "
log "=================================================="
log "Arbeitsverzeichnis: ${APP_DIR}"

# 1. Sicherung der Live-Daten
log "[1/4] Erstelle Backup der Datenbank, Uploads & Accounts..."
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
log "[2/4] Prüfe Git-Status und hole neuesten Code von GitHub..."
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

# 3. Live-Daten verifizieren & Schreibrechte sichern
log "[3/4] Stelle Live-Datenbestand sicher & setze Schreibrechte..."
mkdir -p "${APP_DIR}/data/uploads"
if [ -d "${BACKUP_DIR}" ]; then
  cp -a "${BACKUP_DIR}/." "${APP_DIR}/data/"
  if [ -f "${BACKUP_DIR}/.env.local" ]; then
    cp -a "${BACKUP_DIR}/.env.local" "${APP_DIR}/.env.local"
  fi
  log "  → Alle Live-Daten (wiki-db, uploads, accounts) aus Backup wiederhergestellt"
fi
touch -a "${APP_DIR}/.env.local"
chmod -R 777 "${APP_DIR}/data" 2>/dev/null || true
log "  → Schreibrechte für Docker auf ./data gesichert (chmod 777)"

# 4. Docker Image bauen (ohne Container-Neustart)
log "[4/4] Baue Docker-Image neu (docker compose build)..."
COMPOSE_CMD=""
if docker compose version >/dev/null 2>&1; then
  COMPOSE_CMD="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE_CMD="docker-compose"
else
  error "Weder 'docker compose' noch 'docker-compose' auf dem Server gefunden."
  exit 1
fi

log "  Ausführen: ${COMPOSE_CMD} build"
${COMPOSE_CMD} build
success "Docker-Image erfolgreich mit dem neuesten Code neu gebaut."

# Altes ungenutztes Build-Image aufräumen
docker image prune -f >/dev/null 2>&1 || true

END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))
log "=================================================="
success "Build erfolgreich in ${DURATION} Sekunden beendet!"
log "Der Container kann nun wie gewohnt grafisch in der Web-Oberfläche neu gestartet werden."
log "Backup liegt sicher unter: ${BACKUP_DIR}"
log "=================================================="
