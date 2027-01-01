#!/bin/bash
# runs on the server: builds the uploaded release and starts it. Settings are in /opt/temple/api.env
set -euo pipefail
domain=${1:?give the website domain}
[ -f /opt/temple/api.env ] || { echo 'Put the settings in /opt/temple/api.env first (see ../env.example)'; exit 1; }
pw=$(grep '^DB_PASSWORD=' /opt/temple/api.env | cut -d= -f2-)
grep -q '^DATABASE_URL=' /opt/temple/api.env || echo "DATABASE_URL=postgres://temple:$pw@temple-db:5432/temple" >> /opt/temple/api.env
if ! docker ps --format '{{.Names}}' | grep -qx temple-db; then
  docker rm -f temple-db 2>/dev/null || true
  docker run -d --name temple-db --network temple --restart unless-stopped \
    -e POSTGRES_USER=temple -e POSTGRES_DB=temple -e POSTGRES_PASSWORD="$pw" \
    -v /var/lib/temple-pg:/var/lib/postgresql/data postgres:17-alpine -c shared_buffers=96MB -c max_connections=40
fi
rm -rf /opt/temple/src; mkdir /opt/temple/src
tar -xzf /opt/temple/release.tar.gz -C /opt/temple/src
docker build -t temple-api -f /opt/temple/src/deploy/Dockerfile /opt/temple/src
until docker exec temple-db pg_isready -U temple; do sleep 2; done
docker rm -f temple-api 2>/dev/null || true
docker run -d --name temple-api --network temple --network-alias api --restart unless-stopped --memory 450m \
  --env-file /opt/temple/api.env -v /var/lib/temple-files:/data/files temple-api
docker rm -f temple-web 2>/dev/null || true
docker run -d --name temple-web --network temple --restart unless-stopped -p 80:80 -p 443:443 \
  -e SITE_DOMAIN="$domain" -v /opt/temple/src/deploy/Caddyfile:/etc/caddy/Caddyfile:ro \
  -v /opt/temple/src/deploy/site/browser:/srv/site:ro -v /var/lib/temple-caddy:/data caddy:2-alpine
docker image prune -f >/dev/null
