#!/bin/bash
# End-to-end check of the model fallback through the real HTTP API (no Gemini quota is spent):
# model 1 is "out of daily quota", model 2 is "overloaded", model 3 works.
# Expected: the first message tries 1 -> 2 -> 3 and still answers; later messages go straight to model 3.
SCR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PHP=${PHP_BIN:-/c/xampp/php/php.exe}
cd "$SCR/../.."
LOG="$TEMP/mock_calls.log"; : > "$LOG"
cp .env "$TEMP/env.fb.bak"
python "$SCR/mock_gemini.py" 9098 0.05 "gemini-3.5-flash-lite:429day,gemini-3.1-flash-lite:503" "$LOG" &
MOCK=$!
cleanup() {
  kill $MOCK 2>/dev/null; cp "$TEMP/env.fb.bak" .env; rm -f "$TEMP/env.fb.bak" "$TEMP/fb.out" "$LOG"
  [ -n "$USR" ] && $PHP "$SCR/load_user.php" cleanup "$USR" "$SID" >/dev/null
  # forget the cool-downs created by this test so the real site does not skip those models
  /c/xampp/mysql/bin/mysql.exe -uroot tolkora -e "DELETE FROM rate_limits WHERE bucket IN ($(for m in gemini-3.5-flash-lite gemini-3.1-flash-lite gemini-2.5-flash-lite; do printf "SHA2('model-down:%s',256)," $m; done | sed 's/,$//'))" 2>/dev/null
}
trap cleanup EXIT
printf "\nGEMINI_API_BASE=http://127.0.0.1:9098\nGEMINI_CHAT_MODELS=gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-2.5-flash-lite\n" >> .env
OUT=$($PHP "$SCR/seed_user.php"); SID=$(echo "$OUT" | sed 's/.*"sid":"\([a-f0-9]*\)".*/\1/'); USR=$(echo "$OUT" | sed 's/.*"user":"\([A-Z0-9a-z]*\)".*/\1/'); CONV=$(echo "$OUT" | sed 's/.*"conv":"\([A-Z0-9a-z]*\)".*/\1/')
API=http://localhost/tolkora/backend/public/api/v1
CSRF=$(curl -s -b "tolkora_sid=$SID" $API/csrf | sed 's/.*"token":"\([a-f0-9]*\)".*/\1/')
sleep 1
for i in 1 2 3; do
  printf "message $i -> "
  curl -s -o "$TEMP/fb.out" -w "HTTP %{http_code}  " -H "Origin: http://localhost" -H "Content-Type: application/json" -H "X-CSRF-Token: $CSRF" -b "tolkora_sid=$SID" -X POST -d "{\"conversation_id\":\"$CONV\",\"message\":\"Hello number $i\"}" $API/chat
  grep -o '"reply":"[^"]*"' "$TEMP/fb.out"
  echo "   models called so far: $(sort "$LOG" | uniq -c | awk '{printf "%s(%s) x%s  ", $2,$3,$1}')"
done
