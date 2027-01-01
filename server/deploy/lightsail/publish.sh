#!/bin/sh
# Builds the website, copies it with the API to the Lightsail server and starts it.
#   ./publish.sh <server-ip> [domain]
set -eu
export MSYS_NO_PATHCONV=1
IP=${1:?give the server address}
DOMAIN=${2:-srirajlingeshwarar.com}
TO="ec2-user@$IP"
KEY="$HOME/.ssh/temple-lightsail"   # quoted: the folder name can have spaces
OPT="-o StrictHostKeyChecking=accept-new"
cd "$(dirname "$0")/../.."
(cd .. && npx ng build --output-path server/deploy/site)
tar -czf deploy/lightsail/release.tar.gz package.json package-lock.json tsconfig.json src migrations deploy/Dockerfile deploy/Caddyfile deploy/site/browser
scp -i "$KEY" $OPT deploy/lightsail/release.tar.gz deploy/lightsail/deploy.sh "$TO:/tmp/"
rm deploy/lightsail/release.tar.gz
ssh -i "$KEY" $OPT "$TO" "cloud-init status --wait && sudo mv /tmp/release.tar.gz /tmp/deploy.sh /opt/temple/ && sudo bash /opt/temple/deploy.sh '$DOMAIN'"
