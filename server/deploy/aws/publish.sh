#!/bin/sh
# From this computer: sends the website to S3 and the API to the server.   ./publish.sh <aws-profile> [region]
set -eu
export MSYS_NO_PATHCONV=1   # Git Bash on Windows must not rewrite arguments such as /*
P="--profile ${1:?give the AWS profile name} --region ${2:-ap-south-1}"
cd "$(dirname "$0")/../.."
out() { aws cloudformation describe-stacks $P --stack-name temple-prod --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text | tr -d '\r'; }
SITE=$(out SiteBucket); DATA=$(out DataBucket); ID=$(out InstanceId); CDN=$(out DistributionId)

(cd .. && npx ng build --output-path server/deploy/site)
echo '{ "apiUrl": "/api" }' > deploy/site/browser/config.json
aws s3 sync deploy/site/browser "s3://$SITE" $P --delete
aws cloudfront create-invalidation $P --distribution-id "$CDN" --paths '/*' >/dev/null

tar -czf deploy/aws/api.tar.gz package.json package-lock.json tsconfig.json src migrations deploy/Dockerfile
aws s3 cp deploy/aws/api.tar.gz "s3://$DATA/release/api.tar.gz" $P
rm deploy/aws/api.tar.gz
CMD=$(aws ssm send-command $P --instance-ids "$ID" --document-name AWS-RunShellScript --parameters 'commands=["/opt/temple/deploy.sh"]' --query Command.CommandId --output text)
aws ssm wait command-executed $P --command-id "$CMD" --instance-id "$ID" || true
aws ssm get-command-invocation $P --command-id "$CMD" --instance-id "$ID" --query '[Status,StandardErrorContent]' --output text
curl -fsS "$(out PublicUrl)/api/health" && echo
