#!/bin/sh
# Creates the one Lightsail server ($7 plan, Mumbai) and its fixed address. THIS STARTS MONTHLY BILLING.
#   ./create.sh <aws-profile>
set -eu
export MSYS_NO_PATHCONV=1
P="--profile ${1:?give the AWS profile name} --region ap-south-1"
NAME=temple
KEY="$HOME/.ssh/temple-lightsail"
HERE=$(cd "$(dirname "$0")" && pwd)

# the bundle id is looked up, so that only the $7 Linux plan with a public IPv4 address can be picked
BUNDLE=$(aws lightsail get-bundles $P --query "bundles[?price==\`7.0\` && publicIpv4AddressCount==\`1\` && contains(supportedPlatforms, 'LINUX_UNIX') && starts_with(bundleId, 'micro_')].bundleId | [0]" --output text | tr -d '\r')
[ -n "$BUNDLE" ] && [ "$BUNDLE" != None ] || { echo 'No $7 plan found, nothing created'; exit 1; }

[ -f "$KEY" ] || ssh-keygen -t ed25519 -N '' -f "$KEY" -C temple-lightsail
aws lightsail import-key-pair $P --key-pair-name $NAME-key --public-key-base64 "$(cat "$KEY.pub")" >/dev/null
aws lightsail create-instances $P --instance-names $NAME --availability-zone ap-south-1a \
  --blueprint-id amazon_linux_2023 --bundle-id "$BUNDLE" --key-pair-name $NAME-key --user-data "$(cat "$HERE/setup.sh")" >/dev/null
until [ "$(aws lightsail get-instance-state $P --instance-name $NAME --query state.name --output text | tr -d '\r')" = running ]; do sleep 10; done
aws lightsail allocate-static-ip $P --static-ip-name $NAME-ip >/dev/null
aws lightsail attach-static-ip $P --static-ip-name $NAME-ip --instance-name $NAME >/dev/null
aws lightsail put-instance-public-ports $P --instance-name $NAME \
  --port-infos fromPort=22,toPort=22,protocol=tcp fromPort=80,toPort=80,protocol=tcp fromPort=443,toPort=443,protocol=tcp >/dev/null
# daily snapshot of the whole server, the only extra charge (by size of data)
aws lightsail enable-add-on $P --resource-name $NAME --add-on-request 'addOnType=AutoSnapshot,autoSnapshotAddOnRequest={snapshotTimeOfDay=20:00}' >/dev/null
echo "Server ready at $(aws lightsail get-static-ip $P --static-ip-name $NAME-ip --query staticIp.ipAddress --output text)"
