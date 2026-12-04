# Run a CloudHub release locally

Download and extract `cloudhub-local.zip` from GitHub Releases. The archive includes the CloudHub JAR, which serves the web UI and API on the same origin, and a Docker Compose file for PostgreSQL.

## Setup

1. Install Java 21 or later and Docker with Compose.
2. In the extracted folder, copy `.env.example` to `.env`. Write values without surrounding quotes.
3. For a new database, generate `CLOUDHUB_TOKEN_KEY` with `openssl rand -hex 32`. Generate a separate signing key for `CLOUDHUB_JWT_KEY` with `openssl rand -base64 32`. If you are upgrading an existing database, keep its original token key and database credentials.
4. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `CLOUDHUB_GOOGLE_LOGIN_ENABLED=true`. Register `http://localhost:8080/api/auth/oidc/google/callback` for sign-in and `http://localhost:8080/api/oauth/google/callback` for Drive in your Google OAuth client.
5. To connect Dropbox or OneDrive, fill in the corresponding client ID and secret and register `http://localhost:8080/api/oauth/dropbox/callback` or `http://localhost:8080/api/oauth/onedrive/callback`.

## Start and stop

Run these commands from the extracted folder in PowerShell or Bash:

```sh
docker compose --env-file .env up -d --wait
java -jar cloudhub.jar '--spring.config.import=file:.env[.properties]'
```

Open [CloudHub](http://localhost:8080) and sign in with Google. Press Ctrl+C to stop CloudHub. Run `docker compose stop` to stop PostgreSQL and retain its data.

For updates, keep the same directory, `.env` and Compose volume, then replace the JAR with the new release after stopping the app.
