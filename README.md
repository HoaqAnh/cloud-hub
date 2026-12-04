# CloudHub

CloudHub is a local multi-cloud file portal. Explorer supports copying and moving individual files between connected accounts. Choose a destination account, then use its root folder or browse to a subfolder.
If the destination copy succeeds but removing the original fails, use **Unfinished moves** in Explorer to finish the move later.

To run a packaged build without Node.js or Maven, download `cloudhub-local.zip` from [GitHub Releases](https://github.com/HoaqAnh/cloud-hub/releases) and follow the [local release guide](docs/cloud_storage_portal_local_release.md).

## Prerequisites

- Docker
- JDK 21 or later
- Node.js 24 LTS
- pnpm 11.25.0 (the version pinned in `package.json` and used by CI)

Run `node --version` and `pnpm --version` before starting. If either version differs from the requirements above, switch versions before running `pnpm install` or the dev scripts. On Windows, `Get-Command node,pnpm` shows which executables PowerShell is using.
If this checkout was installed with pnpm 10, stop the frontend and run `pnpm install --frozen-lockfile` with pnpm 11 to rebuild `node_modules` from the existing lockfile.

## Start locally

Create `.env` from `.env.example`. Set and retain `CLOUDHUB_TOKEN_KEY` to decrypt connected storage tokens. For a new install, generate this secret with `openssl rand -hex 32`. To sign in, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` for a Google web OAuth client, set `CLOUDHUB_GOOGLE_LOGIN_ENABLED=true`, and generate a separate signing key with `openssl rand -base64 32` for `CLOUDHUB_JWT_KEY`. Register the configured Google callback for the frontend origin. Open the frontend and sign in with Google. CloudHub creates an account on first sign-in and uses the same account on later sign-ins. See the [Google sign-in setup](docs/cloud_storage_portal_oidc_enrollment.md). The backend and PostgreSQL bind to loopback.

PowerShell:

```powershell
Copy-Item .env.example .env
```

Linux, macOS, or Bash:

```bash
cp .env.example .env
```

The dev scripts load `.env` into the backend process. If `.env` is absent, they use `.env.example`. Google Drive and Google sign-in share the Google OAuth credentials by default. Each uses its own callback. Set `DROPBOX_CLIENT_ID` and `DROPBOX_CLIENT_SECRET` for Dropbox OAuth and `ONEDRIVE_CLIENT_ID` and `ONEDRIVE_CLIENT_SECRET` for Microsoft personal-account OneDrive OAuth. Register the matching frontend-origin callback in each provider app; keep secrets out of frontend variables.

PowerShell:

```powershell
.\scripts\dev.ps1
```

Linux, macOS, or Bash:

```bash
bash scripts/dev.sh
```

Services:

- Frontend: http://localhost:5173
- Backend: http://localhost:8080
- PostgreSQL: localhost:55432

See the [web auth cutover and rollback runbook](docs/cloud_storage_portal_auth_cutover.md) for upgrading an existing deployment.
Use the [MVP acceptance checklist](docs/cloud_storage_portal_mvp_acceptance.md) when validating with real storage accounts.

## Backend development

See the [backend architecture](apps/backend/README.md) for the package layout and dependency rules.

### Restart during development

Spring Boot DevTools restarts the backend when Java classes are compiled into `apps/backend/target/classes`. Enable build on save in your IDE, or run `bash ./mvnw compile` (`.\mvnw.cmd compile` on Windows) from `apps/backend` in a separate terminal. Vite and PostgreSQL stay running. After editing `.env` or changing dependencies, restart the affected process. The packaged backend excludes DevTools.

## HTTP request logs

The backend prints a request summary to stdout and returns an `X-Request-ID` response header. The dev scripts also write rotating logs to `apps/backend/logs/http.log`. Use `tail -f apps/backend/logs/http.log` on Bash or `Get-Content apps/backend/logs/http.log -Wait` on PowerShell. Search for the response ID to find the method, route, status, and duration. The summary excludes request and response content, query parameters, and credentials.

## Frontend workspace packages

- `packages/ui`: shared shadcn/ui primitives, added with the shadcn CLI
- `packages/contracts`: shared TypeScript API/domain interfaces
- `packages/api-client`: JSON API transport and typed errors
- `packages/i18n`: [English and Vietnamese translations](packages/i18n/README.md)

Frontend features are organized under `apps/frontend/src/features/<feature>` with separate `api`, `hooks`, and `components` layers. See [the frontend README](apps/frontend/README.md) for the development commands and component conventions.

## Validate

```powershell
docker compose --env-file .env.example -f infra/docker-compose.yml up -d
Set-Location apps/backend
.\mvnw.cmd test
Set-Location ../frontend
pnpm lint
pnpm build
```

## Development stack

- Maven Spring Boot backend with Flyway and a public `/api/health` endpoint
- Vite React TypeScript frontend with feature-based layers, shadcn/ui, Tailwind, and TanStack Query
- PostgreSQL Docker Compose service
- Initial database migration
- Editor, environment, workspace, and ADR configuration
