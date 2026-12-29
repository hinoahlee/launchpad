#!/usr/bin/env bash
# Deploys one release: pull, migrate, server, worker. Guide: docs/deploy-vps.md.
#
#   ./deploy.sh          the newest image published from main
#   ./deploy.sh <sha>    that commit's image; an older one rolls back

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

[ -f .env ] || { echo "No .env here: cp .env.example .env && chmod 600 .env" >&2; exit 1; }

# The shell's TAG wins over .env's, so the running release stays recorded until the new one has migrated.
export TAG="${1:-main}"
docker compose pull server

# `main` moves with every merge. Pin the commit it means now, so a later restart can't change the version.
if [ "$TAG" = main ]; then
  image="$(docker compose config --images server)"
  TAG="$(docker image inspect "$image" --format '{{index .Config.Labels "org.opencontainers.image.revision"}}')"
  [ -n "$TAG" ] || { echo "$image has no revision label: was it published by CI?" >&2; exit 1; }
  docker compose pull server
fi

echo "==> Deploying $TAG"
# A failure here stops the deploy, and the old release keeps running.
docker compose run --rm migrate

if grep -q '^TAG=' .env; then
  sed -i "s|^TAG=.*|TAG=$TAG|" .env
else
  printf '\nTAG=%s\n' "$TAG" >> .env
fi

if ! docker compose up -d --wait server; then
  docker compose logs --tail 30 server >&2
  echo "The server didn't become ready. Roll back with: ./deploy.sh <older sha>" >&2
  exit 1
fi
docker compose up -d worker

# The worker has no health check: a bad setting shows up as a container that keeps restarting.
sleep 5
worker="$(docker compose ps -aq worker)"
if [ "$(docker inspect "$worker" --format '{{.State.Status}} {{.RestartCount}}')" != "running 0" ]; then
  docker compose logs --tail 30 worker >&2
  echo "The worker didn't stay up." >&2
  exit 1
fi

echo "==> Live: $TAG"
