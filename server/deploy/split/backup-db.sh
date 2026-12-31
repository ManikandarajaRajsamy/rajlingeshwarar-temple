#!/bin/sh
# On the DATABASE server, daily:  0 2 * * * /path/to/deploy/split/backup-db.sh
set -eu
cd "$(dirname "$0")"
mkdir -p backups
docker compose -f db.yml exec -T db pg_dump -U temple temple | gzip > "backups/temple-$(date +%F).sql.gz"
find backups -type f -mtime +14 -delete
