#!/usr/bin/env bash
set -u

# ==============================================================================
# AAP WIKI - VOLLSTÄNDIGE SYSTEM- & SCHREIBRECHTE-DIAGNOSE
# ==============================================================================

echo "=================================================================="
echo "          AAP WIKI - SYSTEM- & SPEICHER-DIAGNOSE                  "
echo "=================================================================="
echo ""

# 1. Host-Umgebung
HOST_USER="$(whoami 2>/dev/null || echo 'unbekannt')"
HOST_UID="$(id -u 2>/dev/null || echo '?')"
HOST_GID="$(id -g 2>/dev/null || echo '?')"
CURRENT_DIR="$(pwd)"

echo "--- 1. HOST-UMGEBUNG & BENUTZER ---"
echo "Aktueller Benutzer:  ${HOST_USER} (UID=${HOST_UID}, GID=${HOST_GID})"
echo "Aktueller Pfad:      ${CURRENT_DIR}"
echo ""

# 2. Port 3000 Check - Wer bedient den Web-Traffic?
echo "--- 2. WER BEDIENT PORT 3000? ---"
PORT_INFO=""
if command -v ss >/dev/null 2>&1; then
  PORT_INFO="$(ss -tlpn 2>/dev/null | grep -E ':3000 ' || true)"
elif command -v netstat >/dev/null 2>&1; then
  PORT_INFO="$(netstat -tlpn 2>/dev/null | grep -E ':3000 ' || true)"
fi

if [ -n "${PORT_INFO}" ]; then
  echo "${PORT_INFO}"
  if echo "${PORT_INFO}" | grep -q 'docker-proxy'; then
    echo ">> ERKENNTNIS: Port 3000 wird von DOCKER betrieben!"
  elif echo "${PORT_INFO}" | grep -q 'node'; then
    echo ">> ERKENNTNIS: Port 3000 wird DIREKT VON NODE.JS (Host/PM2) betrieben!"
  fi
else
  echo "Kein Dienst direkt auf Port :3000 lauschend gefunden (evtl. Nginx/Caddy Reverse Proxy davor?)."
fi
echo ""

# 3. Host Node-Prozesse & PM2
echo "--- 3. LOKALE NODE-PROZESSE & PM2 AUF DEM HOST ---"
NODE_PROCS="$(ps aux 2>/dev/null | grep -E '(node|next-server|server\.js)' | grep -v grep || true)"
if [ -n "${NODE_PROCS}" ]; then
  echo "${NODE_PROCS}"
else
  echo "Keine direkten Node.js Prozesse auf dem Host gefunden."
fi

if command -v pm2 >/dev/null 2>&1; then
  echo ""
  echo "PM2 Status (${HOST_USER}):"
  pm2 list 2>/dev/null || echo "Keine PM2 Instanz unter ${HOST_USER}."
  if [ "${HOST_UID}" != "0" ] && command -v sudo >/dev/null 2>&1; then
    echo "PM2 Status (root):"
    sudo pm2 list 2>/dev/null || echo "Keine PM2 Instanz unter root."
  fi
fi
echo ""

# 4. Docker Container Analyse
echo "--- 4. DOCKER-CONTAINER ANALYSE ---"
WIKI_CONTAINER=""
if command -v docker >/dev/null 2>&1; then
  ALL_CONTAINERS="$(docker ps --format 'table {{.ID}}\t{{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}' 2>/dev/null || true)"
  if [ -n "${ALL_CONTAINERS}" ]; then
    echo "${ALL_CONTAINERS}"
    echo ""
    # Finde Wiki-Container-Kandidaten
    WIKI_CONTAINER="$(docker ps --format '{{.Names}}' 2>/dev/null | grep -Ei '(wiki|aap)' | head -n 1 || true)"
    if [ -z "${WIKI_CONTAINER}" ]; then
      WIKI_CONTAINER="$(docker ps --format '{{.Names}}' 2>/dev/null | head -n 1 || true)"
    fi
  else
    echo "Keine aktiven Docker-Container gefunden (oder keine Docker-Rechte)."
  fi
else
  echo "Docker-Befehl nicht verfuegbar."
fi
echo ""

# 5. Lokaler Ordner-Check (Host)
echo "--- 5. ORDNERRECHTE AUF DEM HOST ---"
DATA_CANDIDATE=""
for d in "${CURRENT_DIR}/data" "${HOME}/aap-wiki/data" "/home/lvlforstner/aap-wiki/data"; do
  if [ -d "${d}" ]; then
    DATA_CANDIDATE="${d}"
    break
  fi
done

if [ -n "${DATA_CANDIDATE}" ]; then
  echo "Gefundener Datenordner: ${DATA_CANDIDATE}"
  ls -ld "${DATA_CANDIDATE}" 2>&1
  if [ -d "${DATA_CANDIDATE}/uploads" ]; then
    ls -ld "${DATA_CANDIDATE}/uploads" 2>&1
  else
    echo "[HINWEIS] ${DATA_CANDIDATE}/uploads existiert noch nicht!"
  fi
  
  echo ""
  echo "Schreibtest auf dem Host als '${HOST_USER}':"
  if mkdir -p "${DATA_CANDIDATE}/uploads" 2>/dev/null && touch "${DATA_CANDIDATE}/uploads/.host_test" 2>/dev/null; then
    rm -f "${DATA_CANDIDATE}/uploads/.host_test"
    echo ">> [OK] Host-Benutzer '${HOST_USER}' kann in ${DATA_CANDIDATE}/uploads schreiben."
  else
    echo ">> [BLOCKIERT] Host-Benutzer '${HOST_USER}' darf NICHT in ${DATA_CANDIDATE}/uploads schreiben (EACCES)!"
    touch "${DATA_CANDIDATE}/uploads/.host_test" 2>&1 || true
  fi
else
  echo "Kein 'data'-Verzeichnis unter ${CURRENT_DIR} oder ~/aap-wiki gefunden."
fi
echo ""

# 6. Container-Interne Prüfung (falls Container gefunden)
if [ -n "${WIKI_CONTAINER}" ]; then
  echo "--- 6. PRÜFUNG IM CONTAINER '${WIKI_CONTAINER}' ---"
  docker exec "${WIKI_CONTAINER}" sh -c '
    echo "Benutzer im Container: $(whoami 2>/dev/null || echo user) (UID=$(id -u), GID=$(id -g))"
    echo "Inhalt & Rechte von /app/data:"
    ls -la /app/data 2>&1
    echo ""
    echo "Schreibtest /app/data/uploads/.test:"
    if touch /app/data/uploads/.test 2>/dev/null; then
      rm -f /app/data/uploads/.test
      echo ">> [ERFOLG] Container kann schreiben!"
    else
      echo ">> [FEHLER] Container kann NICHT schreiben:"
      touch /app/data/uploads/.test 2>&1
    fi
  ' 2>&1 || echo "Konnte Befehl im Container '${WIKI_CONTAINER}' nicht ausfuehren."
  echo ""
fi

# 7. Automatische Empfehlung
echo "=================================================================="
echo "                    DIAGNOSE & LÖSUNGSVORSCHLAG                   "
echo "=================================================================="
TARGET_DIR="${DATA_CANDIDATE:-${CURRENT_DIR}/data}"

echo "Führe folgenden Befehl auf deinem Host aus, um alle Schreibrechte"
echo "für ${TARGET_DIR} und den Upload-Ordner zu reparieren:"
echo ""
echo "  sudo mkdir -p \"${TARGET_DIR}/uploads\""
echo "  sudo chown -R 1000:1000 \"${TARGET_DIR}\""
echo "  sudo chmod -R 775 \"${TARGET_DIR}\""
echo ""
echo "Falls dein Wiki direkt ueber PM2/Host (ohne Docker) laeuft:"
echo "  sudo chown -R \$(id -u):\$(id -g) \"${TARGET_DIR}\""
echo "=================================================================="
