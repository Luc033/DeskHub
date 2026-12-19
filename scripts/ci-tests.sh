#!/bin/sh
set -eu
: "${CHROME_BIN:?Chrome required}" "${FIREFOX_BIN:?Firefox required}"
test -x "$CHROME_BIN"
test -x "$FIREFOX_BIN"
node -e '
  const db = new URL(process.env.DATABASE_URL);
  if (db.protocol !== "postgresql:" || db.host !== "127.0.0.1:5432" ||
      db.pathname !== "/deskhub_test" || db.search || db.hash) process.exit(1);
'
for suite in tests/*.test.js; do
  [ "$suite" != tests/tls.test.js ] || continue
  echo "Running $suite"
  timeout -k 15s 300s node --test --test-reporter=tap "$suite"
done
timeout -k 15s 180s sh ../scripts/test-https.sh
