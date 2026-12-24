#!/usr/bin/env bash
# Accende un Yuvomi di prova con una coppia finta: bash coppia/prova/avvia.sh [porta]
# Prima serve `npm run build`. Database nuovo a ogni avvio, in coppia/prova/.run/ (fuori da git).
set -euo pipefail
QUI=$(cd "$(dirname "$0")" && pwd); PORTA=${1:-3180}
D=$QUI/.run/$PORTA-$(date +%H%M%S); mkdir -p "$D"
cd "$QUI/../.."
[ -f dist/index.html ] || { echo "manca dist/: npm run build"; exit 1; }
if curl -s -o /dev/null "localhost:$PORTA/health"; then echo "la porta $PORTA è occupata"; exit 1; fi
NODE_ENV=development PORT=$PORTA DB_PATH=$D/y.db DATA_DIR=$D SESSION_SECRET=$(printf 'x%.0s' {1..48}) SESSION_SECURE=false \
  TZ=Europe/Rome RATE_LIMIT_MAX_ATTEMPTS=500 nohup node server/index.js > "$D/log" 2>&1 &
PID=$!
for _ in $(seq 60); do curl -sf "localhost:$PORTA/health" >/dev/null && break; sleep .5; done
node "$QUI/semina.mjs" "$PORTA" setup; node "$QUI/semina.mjs" "$PORTA"
echo "http://localhost:$PORTA  utente luca (o anna), password demo1234.  Per spegnere: kill $PID"
