#!/bin/sh
# On the API server (pictures live there), daily:  30 2 * * * /path/to/deploy/split/backup-files.sh
set -eu
cd "$(dirname "$0")"
mkdir -p backups
docker compose -f api.yml exec -T api tar -C /data -cz files > "backups/files-$(date +%F).tar.gz"
find backups -type f -mtime +14 -delete
