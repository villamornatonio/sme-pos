#!/usr/bin/env bash

set -Eeuo pipefail

cd "$(dirname "$0")"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is required to stop the local environment." >&2
  exit 1
fi

echo "Stopping StorePOS..."
docker compose down --remove-orphans
echo "StorePOS stopped. Database data remains in the Docker volume."
