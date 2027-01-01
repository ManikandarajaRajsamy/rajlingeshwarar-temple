#!/bin/sh
# Read-only health check of the live site. Changes nothing.
#   sh check.sh [server-ip] [domain]
set -u
IP=${1:-13.204.191.182}
DOMAIN=${2:-srirajlingeshwarar.com}
KEY="$HOME/.ssh/temple-lightsail"
fail=0

check() {   # label, path, expected status
  got=$(curl -s -o /dev/null -m 20 -w '%{http_code}' "https://$DOMAIN$2")
  if [ "$got" = "$3" ]; then echo "PASS  $1 ($got)"; else echo "FAIL  $1: expected $3, got $got"; fail=1; fi
}

echo "== Website and API"
check "Home page"                      /                200
check "Admin page"                     /admin           200
check "API is running"                 /api/health      200
check "API reads the database"         /api/public/site 200
check "Private data needs sign in"     /api/state       401
check "Donations need sign in"         /api/donations   401

echo "== Server and database"
ssh -i "$KEY" -o ConnectTimeout=15 "ec2-user@$IP" '
  sudo docker ps --format "{{.Names}}: {{.Status}}"
  bad=0
  sudo docker exec temple-db pg_isready -U temple -d temple || bad=1
  sudo docker exec temple-db psql -U temple -d temple -At -F": " -c "
    select \$\$donations\$\$, count(*) from donations union all
    select \$\$families\$\$,  count(*) from families  union all
    select \$\$events\$\$,    count(*) from events    union all
    select \$\$enquiries\$\$, count(*) from enquiries" || bad=1
  echo "API error lines, last 24h: $(sudo docker logs --since 24h temple-api 2>&1 | grep -c ERROR)"
  df -h / | awk "NR==2 {print \"Disk used: \" \$5}"
  free -m | awk "/Mem:/ {print \"Memory free: \" \$7 \" MB\"}"
  exit $bad
' || { echo "FAIL  server or database check failed"; fail=1; }

[ $fail = 0 ] && echo "RESULT: all checks passed" || echo "RESULT: something failed"
exit $fail
