[CmdletBinding()]
param(
    [string]$OutputFile = ""
)

$ErrorActionPreference = "Stop"
if ([string]::IsNullOrWhiteSpace($OutputFile)) {
    $OutputFile = Join-Path $PSScriptRoot "localstack-simulation-output.txt"
}
$started = Get-Date
$outputLines = New-Object System.Collections.Generic.List[string]
$previousDockerConfig = $env:DOCKER_CONFIG
$previousDockerHost = $env:DOCKER_HOST
$temporaryDockerConfig = Join-Path $env:TEMP "photo-gallery-docker-config"
$dockerCommand = Get-Command docker -ErrorAction SilentlyContinue
$docker = if ($dockerCommand) { $dockerCommand.Source } else { $null }

if (-not $docker) {
    $candidate = Join-Path $env:LOCALAPPDATA "Programs\DockerDesktop\resources\bin\docker.exe"
    if (Test-Path $candidate) {
        $docker = $candidate
    }
}
if (-not $docker) {
    throw "Docker CLI was not found. Start Docker Desktop and add its CLI directory to PATH."
}

$composeCommand = Get-Command docker-compose -ErrorAction SilentlyContinue
$compose = if ($composeCommand) { $composeCommand.Source } else { $null }
if (-not $compose -and $docker -match "docker.exe$") {
    $candidate = Join-Path (Split-Path $docker) "docker-compose.exe"
    if (Test-Path $candidate) {
        $compose = $candidate
    }
}

function Add-Output {
    param([AllowEmptyString()][string]$Text)
    $outputLines.Add($Text)
    Write-Output $Text
}

function Invoke-Docker {
    param([Parameter(ValueFromRemainingArguments=$true)][string[]]$Arguments)
    $previousPreference = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        $result = & $docker @Arguments 2>&1 | Out-String
        $exitCode = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previousPreference
    }
    if ($exitCode -ne 0) {
        throw "Docker command failed ($exitCode): docker $($Arguments -join ' ')`n$result"
    }
    return $result.Trim()
}

function Invoke-Compose {
    param([Parameter(ValueFromRemainingArguments=$true)][string[]]$Arguments)
    $outputPrefix = Join-Path $env:TEMP ("photo-gallery-compose-" + [guid]::NewGuid().ToString("N"))
    $stdoutFile = "$outputPrefix.stdout"
    $stderrFile = "$outputPrefix.stderr"
    try {
        if ($compose) {
            $executable = $compose
            $processArguments = $Arguments
        } else {
            $executable = $docker
            $processArguments = @("compose") + $Arguments
        }
        $process = Start-Process -FilePath $executable -ArgumentList $processArguments `
            -NoNewWindow -Wait -PassThru -RedirectStandardOutput $stdoutFile -RedirectStandardError $stderrFile
        $exitCode = $process.ExitCode
        $result = Get-Content -Path $stdoutFile -Raw -ErrorAction SilentlyContinue
        $stderr = Get-Content -Path $stderrFile -Raw -ErrorAction SilentlyContinue
        if ($stderr) {
            $result += [Environment]::NewLine + $stderr
        }
    } finally {
        Remove-Item $stdoutFile, $stderrFile -Force -ErrorAction SilentlyContinue
    }
    if ($exitCode -ne 0) {
        throw "Docker Compose failed ($exitCode): $result"
    }
    return $result.Trim()
}

function Invoke-AwsLocal {
    param([Parameter(ValueFromRemainingArguments=$true)][string[]]$Arguments)
    return Invoke-Docker exec localstack-main awslocal @Arguments
}

try {
    Set-Location $PSScriptRoot
    Add-Output "Photo Gallery LocalStack simulation"
    Add-Output "Started: $($started.ToString('s'))"
    Add-Output "Docker CLI: $docker"
    if ($compose) {
        Add-Output "Compose CLI: $compose"
    } else {
        Add-Output "Compose CLI: docker compose plugin"
    }

    $engineVersion = Invoke-Docker version --format "{{.Server.Version}}"
    Add-Output "Docker Engine: $engineVersion"

    New-Item -ItemType Directory -Force -Path $temporaryDockerConfig | Out-Null
    Set-Content -Path (Join-Path $temporaryDockerConfig "config.json") -Value "{}" -Encoding ASCII
    $env:DOCKER_CONFIG = $temporaryDockerConfig
    $env:DOCKER_HOST = "npipe:////./pipe/dockerDesktopLinuxEngine"

    $composeOutput = Invoke-Compose -Arguments @("up", "--detach")
    Add-Output "Compose up:"
    Add-Output $composeOutput

    Add-Output "Container states:"
    foreach ($container in @("photo_gallery_db", "localstack-main", "photo_gallery_backend", "photo_gallery_frontend")) {
        $containerState = Invoke-Docker -Arguments @("inspect", "--format", "{{.State.Status}}", $container)
        if ($containerState -ne "running") {
            throw "Container $container is not running (state: $containerState)."
        }
        Add-Output "$container = $containerState"
    }

    $mysqlOutput = Invoke-Docker -Arguments @(
        "exec", "--env", "MYSQL_PWD=photopass123", "photo_gallery_db", "mysql",
        "--user=photouser", "--database=photo_gallery", "--batch", "--skip-column-names",
        "--execute", "SELECT 'users', COUNT(*) FROM users UNION ALL SELECT 'albums', COUNT(*) FROM albums UNION ALL SELECT 'photos', COUNT(*) FROM photos UNION ALL SELECT 'comments', COUNT(*) FROM comments;"
    )
    Add-Output "MySQL query results (table, row count):"
    Add-Output $mysqlOutput

    $ready = $false
    for ($attempt = 1; $attempt -le 45; $attempt++) {
        try {
            $health = Invoke-RestMethod -Uri "http://localhost:4566/_localstack/health" -TimeoutSec 5
            if ($health.services.s3 -in @("available", "running") -and
                $health.services.lambda -in @("available", "running")) {
                $ready = $true
                break
            }
        } catch {}
        Start-Sleep -Seconds 2
    }
    if (-not $ready) {
        throw "LocalStack S3 and Lambda did not become available at http://localhost:4566."
    }

    Add-Output "LocalStack S3 status: $($health.services.s3)"
    Add-Output "LocalStack Lambda status: $($health.services.lambda)"
    Add-Output "LocalStack IAM status: $($health.services.iam)"
    Add-Output "LocalStack EC2 status: $($health.services.ec2)"

    $apiHealth = $null
    for ($attempt = 1; $attempt -le 30; $attempt++) {
        try {
            $candidateHealth = Invoke-RestMethod -Uri "http://localhost:5000/api/health" -TimeoutSec 5
            if ($candidateHealth.status -eq "OK") {
                $apiHealth = $candidateHealth
                break
            }
        } catch {}
        Start-Sleep -Seconds 2
    }
    if (-not $apiHealth) {
        throw "Backend did not return a healthy response from /api/health."
    }
    Add-Output "Backend API health: HTTP 200 ($($apiHealth.message))"
    $frontendResponse = $null
    for ($attempt = 1; $attempt -le 30; $attempt++) {
        try {
            $candidateFrontend = Invoke-WebRequest -Uri "http://localhost:3000/" -UseBasicParsing -TimeoutSec 5
            if ($candidateFrontend.StatusCode -eq 200) {
                $frontendResponse = $candidateFrontend
                break
            }
        } catch {}
        Start-Sleep -Seconds 2
    }
    if (-not $frontendResponse) {
        throw "Frontend did not return HTTP 200 at http://localhost:3000/."
    }
    Add-Output "Frontend: HTTP $($frontendResponse.StatusCode)"

    $awsResourcesReady = $false
    for ($attempt = 1; $attempt -le 45; $attempt++) {
        try {
            $function = Invoke-AwsLocal lambda get-function --function-name photo-gallery-thumbnail
            $notification = Invoke-AwsLocal s3api get-bucket-notification-configuration --bucket photo-gallery-uploads |
                ConvertFrom-Json
            if ($function -and $notification.LambdaFunctionConfigurations.Count -gt 0) {
                $awsResourcesReady = $true
                break
            }
        } catch {}
        Start-Sleep -Seconds 2
    }
    if ($awsResourcesReady) {
        Add-Output "AWS resources initialized by the LocalStack ready hook."
    } else {
        $initOutput = Invoke-Docker exec localstack-main bash /etc/localstack/init/ready.d/init-aws.sh
        Add-Output "AWS resources initialized:"
        Add-Output $initOutput
    }

    $testImage = Join-Path $PSScriptRoot "screenshots\Screenshot 2025-12-03 212848.png"
    if (-not (Test-Path $testImage)) {
        throw "Test image was not found: $testImage"
    }

    $testUsername = "localtest$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())"
    $registerBody = @{
        username = $testUsername
        email = "$testUsername@example.test"
        password = "LocalStackTest!2026"
        fullName = "LocalStack Test"
    } | ConvertTo-Json
    $registration = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/register" -Method Post -ContentType "application/json" -Body $registerBody
    if (-not $registration.token) {
        throw "Backend registration did not return an authentication token."
    }
    Add-Output "Backend test user registered: $($registration.user.username)"

    $curlOutput = & curl.exe --fail-with-body --silent --show-error `
        -H "Authorization: Bearer $($registration.token)" `
        -F "photo=@$testImage;type=image/png" `
        -F "title=LocalStack Simulation Photo" `
        -F "description=Image uploaded through the Photo Gallery API" `
        -F "tags=simulation,localstack" `
        -F "isPublic=true" `
        "http://localhost:5000/api/photos"
    if ($LASTEXITCODE -ne 0) {
        throw "Photo Gallery API upload failed ($LASTEXITCODE): $curlOutput"
    }
    $uploadResponse = $curlOutput | ConvertFrom-Json
    $objectKey = "uploads/$($uploadResponse.photo.filename)"
    $thumbnailKey = "thumbnails/uploads/$([IO.Path]::GetFileNameWithoutExtension($uploadResponse.photo.filename))-thumbnail.jpg"
    $uploadSummary = [ordered]@{
        message = $uploadResponse.message
        photo = [ordered]@{
            id = $uploadResponse.photo.id
            title = $uploadResponse.photo.title
            filename = $uploadResponse.photo.filename
            storage = "s3://photo-gallery-uploads/$objectKey"
            filesize = $uploadResponse.photo.filesize
            mimetype = $uploadResponse.photo.mimetype
        }
    }
    Add-Output "Backend photo API response (presigned URLs omitted):"
    Add-Output ($uploadSummary | ConvertTo-Json -Depth 8 -Compress)

    $thumbnailFound = $false
    for ($attempt = 1; $attempt -le 45; $attempt++) {
        try {
            $head = Invoke-AwsLocal s3api head-object --bucket photo-gallery-uploads --key $thumbnailKey
            if ($head) {
                $thumbnailFound = $true
                break
            }
        } catch {}
        Start-Sleep -Seconds 2
    }

    if (-not $thumbnailFound) {
        Add-Output "RESULT: THUMBNAIL NOT CREATED ($thumbnailKey)"
        Add-Output (Invoke-Docker logs localstack-main --tail 200)
        throw "Lambda did not create the expected thumbnail."
    }

    $sourceHead = Invoke-AwsLocal s3api head-object --bucket photo-gallery-uploads --key $objectKey | ConvertFrom-Json
    $head = $head | ConvertFrom-Json
    $photoDetails = Invoke-RestMethod -Uri "http://localhost:5000/api/photos/$($uploadResponse.photo.id)" `
        -Headers @{ Authorization = "Bearer $($registration.token)" } -TimeoutSec 10
    $thumbnailUrl = $photoDetails.photo.thumbnailUrl
    if (-not $thumbnailUrl -or ([Uri]$thumbnailUrl).AbsolutePath -notmatch "/thumbnails/") {
        throw "The photo API did not return the generated thumbnail URL."
    }
    $thumbnailDownloadPath = Join-Path $env:TEMP "photo-gallery-thumbnail-verification.jpg"
    try {
        $thumbnailHttpStatus = & curl.exe --fail-with-body --silent --show-error `
            --output $thumbnailDownloadPath --write-out "%{http_code}" $thumbnailUrl
        if ($LASTEXITCODE -ne 0 -or $thumbnailHttpStatus -ne "200") {
            throw "Thumbnail download failed (HTTP $thumbnailHttpStatus)."
        }
        $thumbnailDownloadSize = (Get-Item $thumbnailDownloadPath).Length
    } finally {
        Remove-Item $thumbnailDownloadPath -Force -ErrorAction SilentlyContinue
    }
    if ($thumbnailDownloadSize -ne $head.ContentLength) {
        throw "Downloaded thumbnail size ($thumbnailDownloadSize) did not match S3 metadata ($($head.ContentLength))."
    }

    Add-Output "Private bucket public-access block:"
    Add-Output (Invoke-AwsLocal s3api get-public-access-block --bucket photo-gallery-uploads)
    Add-Output "Uploaded source object metadata:"
    Add-Output ($sourceHead | ConvertTo-Json -Depth 4)
    Add-Output "Bucket objects:"
    Add-Output (Invoke-AwsLocal s3 ls s3://photo-gallery-uploads --recursive)
    Add-Output "Lambda functions:"
    Add-Output (Invoke-AwsLocal lambda list-functions --query "Functions[].FunctionName" --output table)
    Add-Output "IAM roles:"
    Add-Output (Invoke-AwsLocal iam list-roles --query "Roles[?RoleName=='photo-gallery-lambda-role' || RoleName=='photo-gallery-ec2-role'].RoleName" --output table)
    $instanceIds = @((Invoke-AwsLocal ec2 describe-instances --query "Reservations[].Instances[].InstanceId" --output text).Trim().Split())
    if (-not $instanceIds -or $instanceIds[0] -eq "None") {
        throw "LocalStack EC2 did not report a simulated instance."
    }
    $instanceId = $instanceIds[0]
    $volumeIds = @((Invoke-AwsLocal ec2 describe-instances --instance-ids $instanceId `
        --query "Reservations[].Instances[].BlockDeviceMappings[].Ebs.VolumeId" --output text).Trim().Split())
    if (-not $volumeIds -or $volumeIds[0] -eq "None") {
        throw "The simulated EC2 instance has no EBS volume."
    }
    $volumeId = $volumeIds[0]
    $snapshotDescription = "Photo Gallery LocalStack simulated EBS evidence"
    $snapshotIds = @((Invoke-AwsLocal ec2 describe-snapshots --owner-ids self `
        --filters "Name=volume-id,Values=$volumeId" "Name=description,Values=$snapshotDescription" `
        --query "Snapshots[].SnapshotId" --output text).Trim().Split())
    if (-not $snapshotIds -or $snapshotIds[0] -eq "None") {
        $snapshotId = Invoke-AwsLocal ec2 create-snapshot --volume-id $volumeId `
            --description $snapshotDescription --query "SnapshotId" --output text
        Invoke-AwsLocal ec2 wait snapshot-completed --snapshot-ids $snapshotId | Out-Null
    } else {
        $snapshotId = $snapshotIds[0]
    }
    Add-Output "EC2 simulated instance details:"
    Add-Output (Invoke-AwsLocal ec2 describe-instances --instance-ids $instanceId `
        --query "Reservations[].Instances[].[InstanceId,State.Name,InstanceType,ImageId,BlockDeviceMappings[].Ebs.VolumeId]" --output table)
    Add-Output "EBS simulated volume details:"
    Add-Output (Invoke-AwsLocal ec2 describe-volumes --volume-ids $volumeId `
        --query "Volumes[].[VolumeId,State,Size,VolumeType,SnapshotId,Attachments[].InstanceId]" --output table)
    Add-Output "EBS simulated snapshot details:"
    Add-Output (Invoke-AwsLocal ec2 describe-snapshots --snapshot-ids $snapshotId `
        --query "Snapshots[].[SnapshotId,State,VolumeId,VolumeSize,Description]" --output table)

    $logGroup = "/aws/lambda/photo-gallery-thumbnail"
    $lambdaExecutionLog = $null
    for ($logAttempt = 1; $logAttempt -le 10 -and -not $lambdaExecutionLog; $logAttempt++) {
        $streams = Invoke-AwsLocal logs describe-log-streams --log-group-name $logGroup `
            --order-by LastEventTime --descending --limit 10 --query "logStreams[].logStreamName" --output json |
            ConvertFrom-Json
        foreach ($stream in $streams) {
            $messages = Invoke-AwsLocal logs get-log-events --log-group-name $logGroup `
                --log-stream-name $stream --query "events[].message" --output json | ConvertFrom-Json
            $matchingLog = @($messages | Where-Object {
                $_ -match [regex]::Escape($thumbnailKey) -and $_ -match '"status"\s*:\s*"created"'
            })
            if ($matchingLog.Count -gt 0) {
                $lambdaExecutionLog = $matchingLog[-1]
                break
            }
        }
        if (-not $lambdaExecutionLog) {
            Start-Sleep -Seconds 2
        }
    }
    if (-not $lambdaExecutionLog) {
        throw "CloudWatch Logs did not contain an execution record for $thumbnailKey."
    }
    Add-Output "Lambda execution log for this upload:"
    Add-Output $lambdaExecutionLog
    Add-Output "Thumbnail object metadata:"
    Add-Output ($head | ConvertTo-Json -Depth 4)
    Add-Output "Thumbnail download: HTTP 200, $thumbnailDownloadSize bytes (presigned URL omitted)."
    Add-Output "RESULT: THUMBNAIL CREATED ($thumbnailKey)"

    $finished = Get-Date
    Add-Output "Finished: $($finished.ToString('s'))"
    Add-Output "Duration seconds: $([math]::Round(($finished - $started).TotalSeconds, 1))"
}
catch {
    Add-Output "ERROR: $($_.Exception.Message)"
    throw
}
finally {
    $outputLines.Add("Simulation output saved to: $OutputFile")
    $outputLines | Set-Content -Encoding UTF8 $OutputFile
    Write-Output "Simulation output saved to: $OutputFile"
    if ($null -eq $previousDockerConfig) {
        Remove-Item Env:\DOCKER_CONFIG -ErrorAction SilentlyContinue
    } else {
        $env:DOCKER_CONFIG = $previousDockerConfig
    }
    if ($null -eq $previousDockerHost) {
        Remove-Item Env:\DOCKER_HOST -ErrorAction SilentlyContinue
    } else {
        $env:DOCKER_HOST = $previousDockerHost
    }
    Remove-Item $temporaryDockerConfig -Recurse -Force -ErrorAction SilentlyContinue
}
