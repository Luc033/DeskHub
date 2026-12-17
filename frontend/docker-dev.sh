#!/bin/sh
set -eu
cd /app

# O Compose pode reutilizar node_modules de uma versão anterior.
stamp=node_modules/.deskhub-deps
if ! sha256sum -c "$stamp" >/dev/null 2>&1; then
  npm ci
  npm ls --depth=0
  sha256sum package.json package-lock.json > "$stamp"
fi

if [ "$#" -gt 0 ]; then
  exec "$@"
fi
