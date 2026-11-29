#!/bin/bash
# usage: chatbench.sh <gemini_delay_seconds>
DELAY=${1:-1.5}
SCR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PHP=${PHP_BIN:-/c/xampp/php/php.exe}; AB=${AB_BIN:-/c/xampp/apache/bin/ab.exe}
cd "$SCR/../.."
cp .env "$TEMP/env.chat.bak"
python "$SCR/mock_gemini.py" 9099 $DELAY &
MOCK=$!
cleanup() { kill $MOCK 2>/dev/null; cp "$TEMP/env.chat.bak" .env; rm -f "$TEMP/env.chat.bak" "$TEMP/chat.json" "$TEMP/ab.chat"; [ -n "$USR" ] && $PHP "$SCR/load_user.php" cleanup "$USR" "$SID" >/dev/null; }
trap cleanup EXIT
printf "\nGEMINI_API_BASE=http://127.0.0.1:9099\nRATE_API_PER_MIN=100000000\nRATE_CHAT_PER_MIN=100000000\nCHAT_MESSAGES_PER_DAY=100000000\n" >> .env
OUT=$($PHP "$SCR/seed_user.php"); SID=$(echo "$OUT" | sed 's/.*"sid":"\([a-f0-9]*\)".*/\1/'); USR=$(echo "$OUT" | sed 's/.*"user":"\([A-Z0-9a-z]*\)".*/\1/'); CONV=$(echo "$OUT" | sed 's/.*"conv":"\([A-Z0-9a-z]*\)".*/\1/')
API=http://localhost/tolkora/backend/public/api/v1
CSRF=$(curl -s -b "tolkora_sid=$SID" $API/csrf | sed 's/.*"token":"\([a-f0-9]*\)".*/\1/')
printf '{"conversation_id":"%s","message":"Hello, I goed to school yesterday."}' "$CONV" > "$TEMP/chat.json"
sleep 1
echo "=== POST /chat with a fake Gemini that takes ${DELAY}s per call (2 calls per message, sent in parallel)"
printf "%-12s %9s %10s %9s %9s %9s %8s\n" concurrency req/s mean_ms p50_ms p99_ms ok non2xx
for C in 20 50 100 150 200; do
  N=$((C*3)); [ $N -lt 120 ] && N=120
  $AB -k -q -n $N -c $C -p "$TEMP/chat.json" -T application/json -H "Origin: http://localhost" -H "X-CSRF-Token: $CSRF" -C "tolkora_sid=$SID" $API/chat > "$TEMP/ab.chat" 2>&1
  rps=$(grep "Requests per second" "$TEMP/ab.chat" | awk '{print $4}'); mean=$(grep "Time per request" "$TEMP/ab.chat" | head -1 | awk '{print $4}')
  p50=$(grep "  50%" "$TEMP/ab.chat" | awk '{print $2}'); p99=$(grep "  99%" "$TEMP/ab.chat" | awk '{print $2}')
  nn=$(grep "Non-2xx" "$TEMP/ab.chat" | awk '{print $3}'); ok=$((N-${nn:-0}))
  printf "%-12s %9s %10s %9s %9s %9s %8s\n" "$C" "$rps" "$mean" "$p50" "$p99" "$ok" "${nn:-0}"
  sleep 3
done
