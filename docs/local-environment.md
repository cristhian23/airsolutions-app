# Local environment setup

## Backend API

The API requires `ConnectionStrings:AirSolutionsDb` at runtime.

Set it with either:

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

Then run Docker Compose from `infra/` so the local database reads those values without committing secrets.
