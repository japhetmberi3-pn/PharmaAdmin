#!/usr/bin/env bash
# Démarre le back-office PharmaConnect (MUZAYA).
# Backend : le MÊME que PharmaConnect et ShopX (mon-backend sur 127.0.0.1:8001), démarré
#           ici seulement s'il ne tourne pas déjà. L'en-tête X-App « pharmaconnect-admin »
#           choisit la base du back-office (pharmaconnect_backoffice) + les données PharmaConnect.
# Site    : http://127.0.0.1:3002/admin/login
# Ctrl+C arrête ce que ce script a démarré. Journaux : .logs/ à côté de ce script.

set -u
# Chemins relatifs à ce script : mon-backend est rangé à côté de pharma-admin.
FRONT="$(cd "$(dirname "$0")" && pwd)"
BACK="$(dirname "$FRONT")/mon-backend"
LOGS="$FRONT/.logs"
mkdir -p "$LOGS"

up() { curl -s -o /dev/null --max-time 2 "$1"; }

pids=()
stop() {
  echo
  echo "Arrêt…"
  kill "${pids[@]}" 2>/dev/null
  wait 2>/dev/null
  exit 0
}
trap stop INT TERM

cd "$BACK" || exit 1
if up http://127.0.0.1:8001/up; then
  echo "Backend déjà démarré sur 8001 : on le réutilise."
else
  php artisan config:clear >/dev/null
  php artisan serve --host=127.0.0.1 --port=8001 >"$LOGS/backend.log" 2>&1 & pids+=($!)
fi

cd "$FRONT" || exit 1
npm run dev >"$LOGS/front.log" 2>&1 & pids+=($!)

check() {
  local name=$1 url=$2 log=$3
  for _ in $(seq 1 40); do
    if up "$url"; then echo "  ✓ $name"; return; fi
    sleep 0.5
  done
  echo "  ✗ $name ne répond pas — voir $log :"
  tail -n 8 "$log" 2>/dev/null | sed 's/^/      /'
}

echo "Démarrage…"
check "Backend                  http://127.0.0.1:8001" "http://127.0.0.1:8001/up" "$LOGS/backend.log"
check "Back-office PharmaConnect http://127.0.0.1:3002" "http://127.0.0.1:3002/admin/login" "$LOGS/front.log"
echo
echo "Ouvrez http://127.0.0.1:3002/admin/login  —  Ctrl+C pour arrêter."
wait
