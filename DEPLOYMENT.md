# LocalStack deployment and verification (Windows)

This project is configured for a local course simulation. It does not deploy resources to AWS and does not require paid AWS services.

## What runs

Docker Compose runs:

- `frontend`: production React build served by nginx on port 3000.
- `backend`: Express API on port 5000.
- `db`: MySQL 8 in the private Compose network (the course-approved local substitute for RDS).
- `localstack`: S3, Lambda, IAM, EC2, STS, and CloudWatch Logs APIs on port 4566.

EC2, EBS, and the snapshot are simulated records in LocalStack; no real VM, disk, or public IP is created. The LocalStack S3 bucket is private. Upload events for `uploads/` invoke the thumbnail Lambda; generated images are written under `thumbnails/` and do not retrigger it.

The browser calls the frontend's same-origin `/api` paths. nginx proxies those requests to `http://backend:5000` inside Compose, avoiding cross-origin login/registration requests.

## Prerequisites

1. Start Docker Desktop and use Linux containers.
2. In PowerShell, verify Docker and Compose:

   ```powershell
   docker version
   docker compose version
   ```

3. Install Node.js 20+ and npm for packaging the Lambda source and running the optional host-side tests.
4. Open PowerShell at the repository root:

   ```powershell
   Set-Location "C:\Users\ebi20\Desktop\cloud project\photo_gallery"
   ```

## Create the local environment file

```powershell
Copy-Item .env.example .env
notepad .env
```

Replace every placeholder. Never commit `.env` or real AWS credentials. For this existing project, the first MySQL volume already has a user password; use that existing password in `MYSQL_PASSWORD` for the first run. Changing `.env` later does not change the password stored in an existing `db_data` volume.

Build and start the stack:

```powershell
docker compose config
docker compose build
docker compose up -d
docker compose ps
docker ps
```

## Package and test the Lambda

```powershell
Push-Location .\lambda\thumbnail
npm ci --omit=dev
if (Test-Path .\thumbnail-lambda.zip) { Remove-Item .\thumbnail-lambda.zip -Force }
tar.exe -a -c -f .\thumbnail-lambda.zip index.js package.json node_modules
npm test
Pop-Location
```

The Lambda uses Jimp (JavaScript) for image resizing and does not require Windows native image binaries.

## Run the complete simulation

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\simulate-localstack.ps1
```

The script starts the Compose services, checks container and application health, queries MySQL, verifies LocalStack S3/Lambda/IAM/EC2, posts a test image through the Photo Gallery API, checks S3 source and thumbnail metadata, finds the matching successful Lambda execution log, and downloads the thumbnail. It saves the actual transcript to:

```text
localstack-simulation-output.txt
```

A successful run exits with code 0 and ends in `RESULT: THUMBNAIL CREATED`. The most recent successful run recorded:

- Docker Engine 29.10.2; all four project containers running.
- MySQL query succeeded; the API and frontend returned HTTP 200.
- Private bucket `photo-gallery-uploads`; all four public-access-block settings enabled.
- Lambda `photo-gallery-thumbnail`; matching execution log reported `"status":"created"`.
- Generated JPEG thumbnail download returned HTTP 200 (17,815 bytes).
- Simulated EC2 instance `i-e057d2855c9533130` (`t2.micro`), simulated 8 GiB `gp2` EBS volume `vol-c4a6d61566729d53f`, and snapshot `snap-d6f5d4a23886b9f35` in `completed` state.

These identifiers and statuses describe LocalStack output only, not AWS resources.

## Additional verification

Check container state:

```powershell
docker compose ps
```

Check the API:

```powershell
Invoke-RestMethod http://localhost:5000/api/health
```

Check MySQL from its container:

```powershell
docker compose exec db mysql -uphotouser -pphotopass123 -D photo_gallery -e "SELECT 1; SHOW TABLES;"
```

Run both automated test suites:

```powershell
npm test --prefix .\lambda\thumbnail
npm test --prefix .\backend
```

The latest validation passed both Lambda unit tests and all six backend API integration tests.
The captured test output is saved in `submission-test-results.txt`.

## LocalStack data lifetime

The Compose file sets `PERSISTENCE=1` and mounts `localstack-data` to `/var/lib/localstack`. The ready hook also reinitializes resources as needed. MySQL data is stored separately in the `db_data` volume.

Stop containers without deleting named volumes:

```powershell
docker compose down
```

Do not use `docker compose down --volumes` unless you intend to delete the local MySQL data too.

## Troubleshooting

- **Docker cannot connect:** start Docker Desktop, wait for the Linux engine, then rerun `docker version`.
- **Port already in use:** stop the conflicting process or adjust the port mappings in `docker-compose.yml`.
- **Lambda package missing or stale:** repeat the packaging steps, then rerun the simulation script.
- **Thumbnail check fails:** inspect `docker logs localstack-main` and `docker logs photo_gallery_backend`, then rerun the simulation after correcting the reported failure.
- **MySQL startup delay:** inspect `docker compose logs db`; the script waits for MySQL health before continuing.
- **LocalStack auth:** if the installed LocalStack distribution requests an auth token, set it in a local, untracked environment variable for Compose. Do not put it in source control or the report.

## Scope and cost

No RDS is used; MySQL runs locally in Docker. No real EC2 instance or EBS disk is created. No paid AWS resource has been provisioned by this project. LocalStack simulation runs on the developer's computer; Docker resource usage is local.
