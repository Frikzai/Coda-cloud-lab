#!/usr/bin/env bash
# Empty (all versions included) then delete an S3 bucket. Lab only!
# Usage: rm-bucket.sh <bucket-name>
set -euo pipefail
b="${1:?usage: rm-bucket.sh <bucket-name>}"

# Nothing to do if the bucket is already gone
aws s3api head-bucket --bucket "$b" 2>/dev/null || exit 0

aws s3 rm "s3://$b" --recursive --only-show-errors

for kind in Versions DeleteMarkers; do
  while :; do
    objs=$(aws s3api list-object-versions --bucket "$b" --max-items 500 \
      --query "{Objects: ${kind}[].{Key:Key,VersionId:VersionId}, Quiet: \`true\`}" --output json)
    echo "$objs" | grep -q '"Key"' || break
    aws s3api delete-objects --bucket "$b" --delete "$objs" >/dev/null
  done
done

aws s3api delete-bucket --bucket "$b"
echo "Bucket $b supprimé."
