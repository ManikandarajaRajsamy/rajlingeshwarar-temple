#!/bin/sh
# For stack-single.yml: builds the website, sends it with the API to the server and starts them.
#   ./publish-single.sh <aws-profile> [region]
set -eu
export MSYS_NO_PATHCONV=1   # Git Bash on Windows must not rewrite arguments that start with /
P="--profile ${1:?give the AWS profile name} --region ${2:-ap-south-1}"
cd "$(dirname "$0")/../.."
out() { aws cloudformation describe-stacks $P --stack-name temple-prod --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text | tr -d '\r'; }
DATA=$(out DataBucket); ID=$(out InstanceId)

(cd .. && npx ng build --output-path server/deploy/site)
tar -czf deploy/aws/api.tar.gz package.json package-lock.json tsconfig.json src migrations deploy/Dockerfile deploy/Caddyfile deploy/site/browser
aws s3 cp deploy/aws/api.tar.gz "s3://$DATA/release/api.tar.gz" $P
rm deploy/aws/api.tar.gz
CMD=$(aws ssm send-command $P --instance-ids "$ID" --document-name AWS-RunShellScript --timeout-seconds 900 --parameters 'commands=["cloud-init status --wait","/opt/temple/deploy.sh"]' --query Command.CommandId --output text | tr -d '\r')
until S=$(aws ssm get-command-invocation $P --command-id "$CMD" --instance-id "$ID" --query Status --output text | tr -d '\r'); [ "$S" != InProgress ] && [ "$S" != Pending ]; do sleep 15; done
aws ssm get-command-invocation $P --command-id "$CMD" --instance-id "$ID" --query '[Status,StandardErrorContent]' --output text
[ "$S" = Success ]
