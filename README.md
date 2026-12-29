# Photo Gallery — LocalStack Cloud Simulation

A full-stack photo gallery application built with React, Express, Sequelize, and MySQL. The project demonstrates an AWS-style photo-storage workflow locally using Docker Compose and LocalStack. It does **not** deploy to paid AWS services.

## Project status and verified scope

The current verified deployment is local:

- React/Vite frontend and Express REST API run in Docker.
- MySQL 8 runs in its own Docker container; it substitutes for RDS as permitted by the course guideline.
- LocalStack simulates S3, Lambda, IAM, EC2, and CloudWatch Logs.
- The S3 bucket is private. An upload under `uploads/` invokes the thumbnail Lambda, which writes a JPEG under `thumbnails/uploads/`.
- EC2, EBS, and the snapshot are LocalStack simulation records only. There is no real EC2 server, EBS disk, public IP, or RDS instance.

The end-to-end simulation was run successfully on 2026-12-27. It uploaded a PNG through the API, found the matching Lambda log with `"status":"created"`, and downloaded the generated JPEG thumbnail with HTTP 200. The transcript is in [`localstack-simulation-output.txt`](./localstack-simulation-output.txt).

## Main features

- User registration, login, JWT authentication, and profile updates.
- Photo upload, listing/search, metadata updates, and owner-checked deletion.
- Albums with photo assignment, cover images, and access controls.
- Comments and user-managed folders.
- Multi-file upload, storage summary, favorites, and trash/restore flows.
- S3-backed photo storage and temporary download URLs when `USE_S3=true`.
- Event-driven thumbnail processing with Node.js and Jimp.

## Technology and local architecture

| Component | Local implementation |
| --- | --- |
| Web client | React 18, Vite, Tailwind CSS |
| API | Node.js, Express, Sequelize |
| Database | MySQL 8 in the `db` container |
| Object storage | LocalStack S3, bucket `photo-gallery-uploads` |
| Image processing | LocalStack Lambda `photo-gallery-thumbnail` |
| Identity and permissions | LocalStack IAM roles and policy |
| Compute/storage demonstration | Simulated LocalStack EC2, EBS volume, and snapshot |
| Local logs | LocalStack CloudWatch Logs API |

The browser talks to the API; the API talks to MySQL and S3. S3 object-created events limited to the `uploads/` prefix invoke Lambda. Thumbnails are written under `thumbnails/`, outside the trigger prefix, to prevent recursive invocations. See the [architecture diagram](./diagrams/aws-localstack-architecture.png), [use-case diagram](./diagrams/use-case-diagram.png), and [ER diagram](./diagrams/er-diagram.png).

The frontend sends API requests to its own `/api` origin. nginx proxies them to `http://backend:5000` inside the Compose network, avoiding browser CORS and host-name mismatches.

## Run on Windows

### Prerequisites

- Docker Desktop running with Linux containers.
- Docker Compose v2 (`docker compose version`).
- Node.js 18+ and npm.
- Windows PowerShell.

### Start and verify

From the repository root:

```powershell
Set-Location "C:\Users\ebi20\Desktop\cloud project\photo_gallery"

# Package the Lambda dependencies for LocalStack.
Push-Location .\lambda\thumbnail
npm ci --omit=dev
if (Test-Path .\thumbnail-lambda.zip) { Remove-Item .\thumbnail-lambda.zip -Force }
tar.exe -a -c -f .\thumbnail-lambda.zip index.js package.json node_modules
npm test
Pop-Location

# Start services, run the upload/thumbnail check, and save its transcript.
powershell -NoProfile -ExecutionPolicy Bypass -File .\simulate-localstack.ps1
```

The simulation script starts/checks the stack, tests MySQL and HTTP health endpoints, registers a temporary test user, uploads a project PNG through `POST /api/photos`, verifies the private S3 source and generated JPEG, checks the matching Lambda log, and downloads the thumbnail. The script exits nonzero if a required check fails. Review the actual output in [`localstack-simulation-output.txt`](./localstack-simulation-output.txt); a successful run ends with `RESULT: THUMBNAIL CREATED`.

### Local endpoints

- Frontend: <http://localhost:3000>
- API health: <http://localhost:5000/api/health>
- LocalStack edge endpoint: <http://localhost:4566>
- MySQL: `localhost:3306`, database `photo_gallery`

Before the first Docker Compose run, copy the environment template and replace every placeholder:

```powershell
Copy-Item .env.example .env
notepad .env
```

Never commit `.env`. For an existing `db_data` volume, use the MySQL user password that is already stored in that volume rather than a new password. MySQL is not published to the host in this Compose setup; the backend reaches it through the `db` service name.

Build and run the production-style containers:

```powershell
docker compose config
docker compose build
docker compose up -d
docker compose ps
docker ps
```

The frontend is served by nginx on port 3000, and nginx proxies `/api` and `/uploads` to the backend container.

Run the API integration suite against the running stack:

```powershell
npm test --prefix .\backend
```

### Stop the stack

```powershell
docker compose down
```

MySQL uses a named data volume and is not published to the host. The Compose file sets LocalStack `PERSISTENCE=1` and mounts `localstack-data`; the initialization script recreates or updates configured resources when LocalStack starts.

## Security and deployment boundary

- The S3 bucket has all four public-access-block settings enabled. Application downloads use temporary presigned URLs.
- IAM permissions in this simulation are scoped to the project bucket and Lambda logging.
- Compose credentials and JWT settings are development-only; never use them with real AWS or production data.
- Do not commit `.env` files, LocalStack auth tokens, or real AWS credentials.
- This submission intentionally targets LocalStack, not paid AWS. No live AWS endpoints or deployed AWS resources are claimed.

## Submission files

- [`DEPLOYMENT.md`](./DEPLOYMENT.md): Windows setup, run, and troubleshooting instructions.
- [`localstack-simulation-output.txt`](./localstack-simulation-output.txt): actual successful simulation transcript.
- [`submission-test-results.txt`](./submission-test-results.txt): actual Lambda and backend test output.
- [`REPORT.docx`](./REPORT.docx) and [`REPORT.pdf`](./REPORT.pdf): project report and evidence.
- [`screenshots/`](./screenshots/): application screenshots.
- [`diagrams/`](./diagrams/): use-case, ER, and local AWS architecture diagrams.
- [`tools/build-submission-report.py`](./tools/build-submission-report.py): regenerates the report and diagrams (requires `python-docx`, `reportlab`, and `Pillow`).

The course guideline also asks for a 5–7 minute demonstration video. The team must record that video; it is not generated by the simulation script.

## Team

- Ebinezer Chala — 1085/16
- Kenenisa Gebi — 1747/16
- Fediwak Belay — 1231/16
- Daniel Solomon — 1007/16
- Nasir Nega — 2156/16

Individual task allocations have not yet been verified by the team. The report marks this explicitly rather than inventing contributions; confirm and complete the contribution table before submission.
