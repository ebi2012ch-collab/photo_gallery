#!/bin/bash
set -euo pipefail

export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-eu-north-1}"
BUCKET="photo-gallery-uploads"
FUNCTION_NAME="photo-gallery-thumbnail"
ROLE_NAME="photo-gallery-lambda-role"
LAMBDA_ZIP="/lambda/thumbnail/thumbnail-lambda.zip"
LOG="/tmp/localstack-init.log"

echo "Initializing Photo Gallery LocalStack resources..." | tee -a "$LOG"

if ! awslocal s3api head-bucket --bucket "$BUCKET" >/dev/null 2>&1; then
  awslocal s3api create-bucket \
    --bucket "$BUCKET" \
    --region "$AWS_DEFAULT_REGION" \
    --create-bucket-configuration LocationConstraint="$AWS_DEFAULT_REGION"
fi

awslocal s3api put-public-access-block \
  --bucket "$BUCKET" \
  --public-access-block-configuration \
  "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"

cat > /tmp/lambda-trust-policy.json <<'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {"Service": "lambda.amazonaws.com"},
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF

if ! awslocal iam get-role --role-name "$ROLE_NAME" >/dev/null 2>&1; then
  awslocal iam create-role \
    --role-name "$ROLE_NAME" \
    --assume-role-policy-document file:///tmp/lambda-trust-policy.json
fi

cat > /tmp/lambda-s3-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::${BUCKET}/*"
    },
    {
      "Effect": "Allow",
      "Action": ["logs:CreateLogGroup", "logs:CreateLogStream", "logs:PutLogEvents"],
      "Resource": "*"
    }
  ]
}
EOF

awslocal iam put-role-policy \
  --role-name "$ROLE_NAME" \
  --policy-name "PhotoGalleryS3Policy" \
  --policy-document file:///tmp/lambda-s3-policy.json

EC2_ROLE_NAME="photo-gallery-ec2-role"
EC2_PROFILE_NAME="photo-gallery-ec2-profile"

cat > /tmp/ec2-trust-policy.json <<'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {"Service": "ec2.amazonaws.com"},
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF

if ! awslocal iam get-role --role-name "$EC2_ROLE_NAME" >/dev/null 2>&1; then
  awslocal iam create-role \
    --role-name "$EC2_ROLE_NAME" \
    --assume-role-policy-document file:///tmp/ec2-trust-policy.json
fi

cat > /tmp/ec2-s3-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::${BUCKET}/*"
    },
    {
      "Effect": "Allow",
      "Action": ["s3:ListBucket"],
      "Resource": "arn:aws:s3:::${BUCKET}"
    }
  ]
}
EOF

awslocal iam put-role-policy \
  --role-name "$EC2_ROLE_NAME" \
  --policy-name "PhotoGalleryEC2S3Policy" \
  --policy-document file:///tmp/ec2-s3-policy.json

if ! awslocal iam get-instance-profile --instance-profile-name "$EC2_PROFILE_NAME" >/dev/null 2>&1; then
  awslocal iam create-instance-profile --instance-profile-name "$EC2_PROFILE_NAME" >/dev/null
  awslocal iam add-role-to-instance-profile \
    --instance-profile-name "$EC2_PROFILE_NAME" \
    --role-name "$EC2_ROLE_NAME" >/dev/null
fi

if [ ! -f "$LAMBDA_ZIP" ]; then
  echo "Lambda zip missing at $LAMBDA_ZIP" | tee -a "$LOG"
  exit 1
fi

ROLE_ARN="arn:aws:iam::000000000000:role/$ROLE_NAME"
LOCAL_CODE_SHA=$(python3 -c 'import base64, hashlib, sys; print(base64.b64encode(hashlib.sha256(open(sys.argv[1], "rb").read()).digest()).decode())' "$LAMBDA_ZIP")

if awslocal lambda get-function --function-name "$FUNCTION_NAME" >/dev/null 2>&1; then
  REMOTE_CODE_SHA=$(awslocal lambda get-function \
    --function-name "$FUNCTION_NAME" \
    --query 'Configuration.CodeSha256' \
    --output text)
  if [ "$LOCAL_CODE_SHA" != "$REMOTE_CODE_SHA" ]; then
    awslocal lambda update-function-code \
      --function-name "$FUNCTION_NAME" \
      --zip-file "fileb://${LAMBDA_ZIP}" >/dev/null
  fi
else
  awslocal lambda create-function \
    --function-name "$FUNCTION_NAME" \
    --runtime nodejs20.x \
    --role "$ROLE_ARN" \
    --handler index.handler \
    --zip-file "fileb://${LAMBDA_ZIP}" \
    --timeout 30 \
    --environment "Variables={AWS_REGION=${AWS_DEFAULT_REGION},S3_ENDPOINT=http://localstack-main:4566,S3_FORCE_PATH_STYLE=true}" >/dev/null
fi

FUNCTION_ARN=$(awslocal lambda get-function --function-name "$FUNCTION_NAME" --query 'Configuration.FunctionArn' --output text)
awslocal lambda wait function-active-v2 --function-name "$FUNCTION_NAME"

if awslocal lambda get-policy --function-name "$FUNCTION_NAME" >/dev/null 2>&1; then
  awslocal lambda remove-permission \
    --function-name "$FUNCTION_NAME" \
    --statement-id "s3-${BUCKET}" >/dev/null
fi

awslocal lambda add-permission \
  --function-name "$FUNCTION_NAME" \
  --statement-id "s3-${BUCKET}" \
  --action "lambda:InvokeFunction" \
  --principal s3.amazonaws.com \
  --source-arn "arn:aws:s3:::${BUCKET}"

cat > /tmp/s3-notification.json <<EOF
{
  "LambdaFunctionConfigurations": [
    {
      "LambdaFunctionArn": "${FUNCTION_ARN}",
      "Events": ["s3:ObjectCreated:*"],
      "Filter": {
        "Key": {
          "FilterRules": [
            {"Name": "prefix", "Value": "uploads/"}
          ]
        }
      }
    }
  ]
}
EOF

awslocal s3api put-bucket-notification-configuration \
  --bucket "$BUCKET" \
  --notification-configuration file:///tmp/s3-notification.json

if awslocal ec2 describe-instances --query 'Reservations[].Instances[].InstanceId' --output text 2>/dev/null | grep -q i-; then
  echo "EC2 simulation already has an instance." | tee -a "$LOG"
else
  awslocal ec2 run-instances \
    --image-id ami-12345678 \
    --instance-type t2.micro \
    --count 1 >/tmp/ec2-create.json
  echo "EC2 simulation instance created." | tee -a "$LOG"
fi

INSTANCE_ID=$(awslocal ec2 describe-instances \
  --query 'Reservations[].Instances[].InstanceId' \
  --output text | awk 'NF {print $1; exit}')
VOLUME_ID=$(awslocal ec2 describe-instances \
  --instance-ids "$INSTANCE_ID" \
  --query 'Reservations[].Instances[].BlockDeviceMappings[].Ebs.VolumeId' \
  --output text)
SNAPSHOT_DESCRIPTION="Photo Gallery LocalStack simulated EBS evidence"
SNAPSHOT_ID=$(awslocal ec2 describe-snapshots \
  --owner-ids self \
  --filters "Name=volume-id,Values=${VOLUME_ID}" "Name=description,Values=${SNAPSHOT_DESCRIPTION}" \
  --query 'Snapshots[0].SnapshotId' \
  --output text)

if [ -z "$VOLUME_ID" ] || [ "$VOLUME_ID" = "None" ]; then
  echo "EC2 simulation did not attach an EBS volume." | tee -a "$LOG"
  exit 1
fi

if [ -z "$SNAPSHOT_ID" ] || [ "$SNAPSHOT_ID" = "None" ]; then
  SNAPSHOT_ID=$(awslocal ec2 create-snapshot \
    --volume-id "$VOLUME_ID" \
    --description "$SNAPSHOT_DESCRIPTION" \
    --query 'SnapshotId' \
    --output text)
fi
awslocal ec2 wait snapshot-completed --snapshot-ids "$SNAPSHOT_ID"

INSTANCE_STATE=$(awslocal ec2 describe-instances \
  --instance-ids "$INSTANCE_ID" \
  --query 'Reservations[0].Instances[0].State.Name' \
  --output text)
VOLUME_DETAILS=$(awslocal ec2 describe-volumes \
  --volume-ids "$VOLUME_ID" \
  --query 'Volumes[0].[State,Size,VolumeType]' \
  --output text)
SNAPSHOT_STATE=$(awslocal ec2 describe-snapshots \
  --snapshot-ids "$SNAPSHOT_ID" \
  --query 'Snapshots[0].State' \
  --output text)

echo "Private bucket: $BUCKET" | tee -a "$LOG"
echo "Lambda function: $FUNCTION_NAME" | tee -a "$LOG"
echo "Lambda ARN: $FUNCTION_ARN" | tee -a "$LOG"
echo "S3 trigger: uploads/* -> $FUNCTION_NAME" | tee -a "$LOG"
echo "Simulated EC2 instance: $INSTANCE_ID ($INSTANCE_STATE, t2.micro, ami-12345678)" | tee -a "$LOG"
echo "Simulated EBS volume: $VOLUME_ID ($VOLUME_DETAILS)" | tee -a "$LOG"
echo "Simulated EBS snapshot: $SNAPSHOT_ID ($SNAPSHOT_STATE)" | tee -a "$LOG"
