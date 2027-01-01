#!/bin/sh
# Makes the live database reachable on this computer at localhost:5434, through SSH.
# Leave it running while you use the database; press Ctrl+C to close it.
#   sh db-tunnel.sh [server-ip]
set -eu
export MSYS_NO_PATHCONV=1
IP=${1:-13.204.191.182}
KEY="$HOME/.ssh/temple-lightsail"
DB=$(ssh -i "$KEY" "ec2-user@$IP" "sudo docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' temple-db")
echo "Live database is now on localhost:5434  (database temple, user temple). Ctrl+C to close."
exec ssh -i "$KEY" -N -o ExitOnForwardFailure=yes -L "127.0.0.1:5434:$DB:5432" "ec2-user@$IP"
