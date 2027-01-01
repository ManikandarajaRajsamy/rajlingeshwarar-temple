#!/bin/bash
# runs once on the new server
set -euo pipefail
# swap: 1 GB of memory is tight for building the API and running PostgreSQL
fallocate -l 2G /swapfile; chmod 600 /swapfile; mkswap /swapfile; swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
dnf install -y docker
systemctl enable --now docker
docker network create temple
mkdir -p /opt/temple /var/lib/temple-pg /var/lib/temple-files /var/lib/temple-caddy
chown 1000:1000 /var/lib/temple-files
