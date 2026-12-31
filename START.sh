#!/bin/sh
set -eu
cd "$(dirname "$0")"
node doctor.mjs
exec node server.mjs "${1:-../a9-devstack-state}"
