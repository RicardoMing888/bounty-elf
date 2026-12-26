#!/usr/bin/env bash
# Bounty Elf local demo: boots the server on a scratch data file,
# exercises the API end to end, then shuts down. No network, no keys.
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="${PORT:-18080}"
TMP="$(mktemp -d)"
trap 'kill ${SERVER_PID:-} 2>/dev/null || true; rm -rf "$TMP"' EXIT

DATA_FILE="$TMP/tasks.json" PORT="$PORT" node server.js &
SERVER_PID=$!
for _ in $(seq 1 30); do
  curl -sf "http://127.0.0.1:$PORT/api/health" >/dev/null && break
  sleep 0.2
done

echo "== health / connector modes =="
curl -s "http://127.0.0.1:$PORT/api/health"
echo; echo "== elf verdict + top 3 (titles only) =="
curl -s "http://127.0.0.1:$PORT/api/plan" | node -e '
  let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
    const p=JSON.parse(s);
    console.log("verdict:",p.verdict);
    p.focusTop3.forEach((t,i)=>console.log(`${i+1}. [score ${t.score}] ${t.title} — ${t.reasons.join("; ")}`));
    console.log(`open=${p.openCount} overdue=${p.overdue.length} prizeAtStake7d=$${p.prizeAtStake7d}`);
  });'
echo; echo "== quick-add =="
curl -s -X POST "http://127.0.0.1:$PORT/api/tasks/quick" \
  -H 'content-type: application/json' \
  -d '{"text":"Submit Hack-mas entry by 2027-01-01 prize $2500 effort 2h"}'
echo; echo "== daily brief (first 14 lines) =="
curl -s "http://127.0.0.1:$PORT/api/brief.md" | head -14
echo "== Box sync (mock locally; live via Sprites connector on a Sprite) =="
curl -s -X POST "http://127.0.0.1:$PORT/api/box/sync"
echo; echo "== Deepgram speak (mock locally) =="
curl -s -X POST "http://127.0.0.1:$PORT/api/deepgram/speak"
echo; echo "Demo OK. Open http://127.0.0.1:$PORT/ while running:  npm start"
