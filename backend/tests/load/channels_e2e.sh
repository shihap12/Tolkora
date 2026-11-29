#!/bin/bash
# End-to-end check (real HTTP API, fake Gemini, no quota spent) that VOICE and TEXT are separate:
#  - text starts with the first model of GEMINI_CHAT_MODELS, voice with the first of GEMINI_VOICE_MODELS
#  - voice turns are stored with source "voice"
#  - the daily cap of typed messages does not touch voice turns
SCR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PHP=${PHP_BIN:-/c/xampp/php/php.exe}
cd "$SCR/../.."
LOG="$TEMP/mock_calls.log"; : > "$LOG"
cp .env "$TEMP/env.ch.bak"
python "$SCR/mock_gemini.py" 9097 0.05 "" "$LOG" &
MOCK=$!
cleanup() { kill $MOCK 2>/dev/null; cp "$TEMP/env.ch.bak" .env; rm -f "$TEMP/env.ch.bak" "$TEMP/ch.out" "$LOG"; [ -n "$USR" ] && $PHP "$SCR/load_user.php" cleanup "$USR" "$SID" >/dev/null; }
trap cleanup EXIT
printf "\nGEMINI_API_BASE=http://127.0.0.1:9097\nCHAT_MESSAGES_PER_DAY=2\n" >> .env
OUT=$($PHP "$SCR/seed_user.php"); SID=$(echo "$OUT" | sed 's/.*"sid":"\([a-f0-9]*\)".*/\1/'); USR=$(echo "$OUT" | sed 's/.*"user":"\([A-Z0-9a-z]*\)".*/\1/'); CONV=$(echo "$OUT" | sed 's/.*"conv":"\([A-Z0-9a-z]*\)".*/\1/')
API=http://localhost/tolkora/backend/public/api/v1
CSRF=$(curl -s -b "tolkora_sid=$SID" $API/csrf | sed 's/.*"token":"\([a-f0-9]*\)".*/\1/')
sleep 1
send() { # $1 = label, $2 = extra json
  : > "$LOG"
  code=$(curl -s -o "$TEMP/ch.out" -w "%{http_code}" -H "Origin: http://localhost" -H "Content-Type: application/json" -H "X-CSRF-Token: $CSRF" -b "tolkora_sid=$SID" -X POST -d "{\"conversation_id\":\"$CONV\",\"message\":\"Hello from $1\"$2}" $API/chat)
  printf "%-22s HTTP %s  first model called: %s  answered by: %s\n" "$1" "$code" "$(head -1 "$LOG" | awk '{print $1}')" "$(grep -o 'answered by [a-z0-9.-]*' "$TEMP/ch.out" | sed 's/answered by //')"
}
send "bad source value" ',"source":"phone"'
send "typed #1" ""
send "spoken #1" ',"source":"voice"'
send "typed #2" ""
send "typed #3 (cap=2)" ""
send "spoken #2 (after cap)" ',"source":"voice"'
echo "stored message sources in the test conversation:"
curl -s -b "tolkora_sid=$SID" $API/conversations/$CONV/messages | grep -o '"source":"[a-z]*"' | sort | uniq -c | tr '\n' ' '; echo
