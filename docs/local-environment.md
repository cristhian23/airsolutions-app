# Local environment setup

## Backend API

The API requires `ConnectionStrings:AirSolutionsDb` at runtime.

In local `Development`, `dotnet run` now auto-loads the connection details from `infra/.env` when that file exists.

Set it with either:

- `infra/.env` for the local Docker PostgreSQL flow,
- the `ConnectionStrings__AirSolutionsDb` environment variable, or
- .NET user secrets for `backend/src/AirSolutions.Api`

Example connection string:

`Host=localhost;Port=5432;Database=airsolutionsdb;Username=airsolutions;Password=change-me`

Optional development seed flag:

- `SeedData__Enabled=true`

Without that flag, the sample development data will not be inserted.

## Frontend

Create `frontend/airsolutions-web/.env.local` from `frontend/airsolutions-web/.env.example` and set:

- `NEXT_PUBLIC_API_BASE_URL=http://localhost:5098/api`

This value is public and safe to expose in the browser.

## Local Postgres with Docker Compose

Create `infra/.env` from `infra/.env.example` and set:

- `AIRSOLUTIONS_DB_NAME`
- `AIRSOLUTIONS_DB_USER`
- `AIRSOLUTIONS_DB_PASSWORD`

Recommended local dev flow:

1. Create `infra/.env` locally and do **not** commit it.
2. Start PostgreSQL with Docker Compose, or run `./scripts/dev.ps1` from the repo root.
3. The script will:
   - start PostgreSQL with `infra/.env`
   - build `ConnectionStrings__AirSolutionsDb` for the backend process
   - enable development seeding
   - start the frontend dev server

If you only want the backend, you can run this from `backend/src/AirSolutions.Api` after PostgreSQL is up:

`dotnet run`

Seeded development accounts:

- admin user: `admin` / `admin1234`
- technician user: `tecnico` / `tec1234`

If you want a clean local database, run `./scripts/db-reset.ps1` first.
