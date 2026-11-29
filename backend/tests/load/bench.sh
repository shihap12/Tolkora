#!/bin/bash
# usage: bench.sh <label> <concurrency> <requests>
LABEL=$1; C=${2:-20}; N=${3:-600}
SCR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PHP=${PHP_BIN:-/c/xampp/php/php.exe}; AB=${AB_BIN:-/c/xampp/apache/bin/ab.exe}
cd "$SCR/../.."
cp .env "$TEMP/env.bench.bak"
trap 'cp "$TEMP/env.bench.bak" .env; rm -f "$TEMP/env.bench.bak"; [ -n "$USR" ] && $PHP "$SCR/load_user.php" cleanup "$USR" "$SID" >/dev/null' EXIT
printf "\nRATE_API_PER_MIN=100000000\nRATE_CHAT_PER_MIN=100000000\nRATE_IP_MULTIPLIER=1\n" >> .env
OUT=$($PHP "$SCR/seed_user.php"); SID=$(echo "$OUT" | sed 's/.*"sid":"\([a-f0-9]*\)".*/\1/'); USR=$(echo "$OUT" | sed 's/.*"user":"\([A-Z0-9a-z]*\)".*/\1/'); CONV=$(echo "$OUT" | sed 's/.*"conv":"\([A-Z0-9a-z]*\)".*/\1/')
API=http://localhost/tolkora/backend/public/api/v1
echo "=== $LABEL  (c=$C, n=$N)"
printf "%-26s %9s %9s %9s %9s %7s\n" endpoint req/s mean_ms p50_ms p99_ms failed
for ep in "health:/health" "csrf(session):/csrf" "me:/me" "usage:/usage" "conversations:/conversations" "messages(40):/conversations/$CONV/messages"; do
  name=${ep%%:*}; path=${ep#*:}
  # sanity: the endpoint must really answer {"ok":true} before we trust any number (a PHP fatal can still be HTTP 200)
  curl -s -b "tolkora_sid=$SID" "$API$path" | grep -q '"ok":true' || { echo "$name: endpoint does not answer ok:true - aborting"; continue; }
  R=$($AB -k -q -n $N -c $C -C "tolkora_sid=$SID" "$API$path" 2>&1)
  rps=$(echo "$R" | grep "Requests per second" | awk '{print $4}')
  mean=$(echo "$R" | grep "Time per request" | head -1 | awk '{print $4}')
  p50=$(echo "$R" | grep "  50%" | awk '{print $2}')
  p99=$(echo "$R" | grep "  99%" | awk '{print $2}')
  fl=$(echo "$R" | grep "Failed requests" | awk '{print $3}'); nn=$(echo "$R" | grep "Non-2xx" | awk '{print $3}')
  printf "%-26s %9s %9s %9s %9s %7s\n" "$name" "$rps" "$mean" "$p50" "$p99" "${fl}/${nn:-0}"
done
