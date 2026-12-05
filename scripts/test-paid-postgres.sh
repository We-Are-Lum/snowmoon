#!/bin/zsh
# test:paid on a real Postgres, N times (Nate, 2026-12-05: "Run test:paid 20 times against a real local Postgres instead
# of PGlite"). Makes a throwaway cluster in a new temporary folder (trust sign-in, 127.0.0.1 only, its own port), runs
# test:paid against it N times with TEST_PG_URL (a fresh database each time; the studio roles reset between runs), then
# stops the server. Nothing here reads .env.local or reaches any other database.
#   PG_BIN=/opt/homebrew/opt/postgresql@17/bin scripts/test-paid-postgres.sh 20
set -u
N=${1:-20}
BIN=${PG_BIN:-/opt/homebrew/opt/postgresql@17/bin}
PORT=${PG_PORT:-55432}
DIR=$(mktemp -d /tmp/test-paid-pg.XXXXXX)
ME=$(whoami)
URL="postgres://$ME@127.0.0.1:$PORT"
"$BIN/initdb" -D "$DIR/data" -U "$ME" -A trust -E UTF8 --locale=C > "$DIR/initdb.log" 2>&1 || { cat "$DIR/initdb.log"; exit 1; }
"$BIN/pg_ctl" -D "$DIR/data" -l "$DIR/server.log" -o "-p $PORT -k $DIR -c listen_addresses=127.0.0.1" -w start > /dev/null || { cat "$DIR/server.log"; exit 1; }
trap '"$BIN/pg_ctl" -D "$DIR/data" -m fast -w stop > /dev/null' EXIT
echo "Postgres $("$BIN/postgres" --version | awk '{print $3}') on 127.0.0.1:$PORT ($DIR)"
pass=0; fail=0
for i in $(seq 1 $N); do
  out=$(TEST_PG_URL=$URL PSQL="$BIN/psql" npx tsx --conditions=react-server scripts/test-paid.ts 2>&1)
  if [ $? -eq 0 ]; then pass=$((pass + 1)); echo "run $i: $(echo "$out" | tail -1 | cut -c1-60)"; else fail=$((fail + 1)); echo "run $i: FAILED"; echo "$out" | grep -v "^ok" | head -12 | cut -c1-400; fi
  # Reset for the next run: the run's database, then the cluster-wide roles its migrations made.
  for d in $("$BIN/psql" -X -A -t "$URL/postgres" -c "select datname from pg_database where datname like 'paid_test_%'"); do "$BIN/psql" -X -q "$URL/postgres" -c "drop database $d" > /dev/null; done
  "$BIN/psql" -X -A -t "$URL/postgres" -c "select rolname from pg_roles where rolname not like 'pg_%' and rolname <> '$ME'" | while read r; do "$BIN/psql" -X -q "$URL/postgres" -c "drop role \"$r\"" > /dev/null 2>&1; done
done
echo "real Postgres: $pass passed, $fail failed, of $N"
