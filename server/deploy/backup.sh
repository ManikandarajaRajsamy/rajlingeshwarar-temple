#!/bin/sh
# Daily backup of the database and pictures, kept 14 days. Add to cron:  0 2 * * * /path/to/deploy/backup.sh
# Copy the files off the server too (for example to S3): a backup on the same disk does not survive losing it.
set -eu
cd "$(dirname "$0")"
mkdir -p backups
docker compose exec -T db pg_dump -U temple temple | gzip > "backups/temple-$(date +%F).sql.gz"
docker compose exec -T api tar -C /data -cz files > "backups/files-$(date +%F).tar.gz"
find backups -type f -mtime +14 -delete
