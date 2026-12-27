param(
    [Parameter(Mandatory=$true)]
    [string]$FunctionName,

    [Parameter(Mandatory=$true)]
    [string]$Region,

    [Parameter(Mandatory=$true)]
    [string]$BucketName,

    [string]$RoleArn = ""
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Set-Location $scriptDir
npm install --omit=dev

$zipPath = Join-Path $scriptDir "thumbnail-lambda.zip"
if (Test-Path $zipPath) {
    Remove-Item $zipPath -Force
}

Compress-Archive -Path @("index.js", "package.json", "node_modules") -DestinationPath $zipPath

if ($RoleArn) {
    aws lambda create-function `
        --function-name $FunctionName `
        --runtime nodejs20.x `
        --role $RoleArn `
        --handler index.handler `
        --zip-file "fileb://$zipPath" `
        --region $Region `
        --environment "Variables={AWS_REGION=$Region}"
} else {
    Write-Output "Package created: $zipPath"
    Write-Output "Create the AWS Lambda function with the zip file and an IAM role that can GetObject and PutObject in bucket: $BucketName"
}
