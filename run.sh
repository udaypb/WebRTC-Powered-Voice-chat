#!/bin/sh
set -eu

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo 'WebRT needs Node.js 16.13+ and npm. Install Node.js, then run ./run.sh again.' >&2
  exit 1
fi

node -e "if (Number(process.versions.node.split('.')[0]) < 16) { console.error('WebRT needs Node.js 16.13+'); process.exit(1) }"
npm ci --omit=dev
exec node server.js
