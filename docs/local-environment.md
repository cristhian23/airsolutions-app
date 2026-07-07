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

### Local evidence storage integration

If you want to test the service-evidence photo flow against Supabase Storage from local `dotnet run`, also set these environment variables for the backend process:

- `SUPABASE_URL=https://your-project.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY=<server-only secret>`
- `SUPABASE_BUCKET_SERVICE_EVIDENCE=service-evidence`

These values should not be committed. They are only needed when you want real evidence uploads, signed-image viewing, or evidence deletion to hit Supabase from local development.

### Local platform admin integration

If you want the owner-only `/admin` flow to work from local `dotnet run`, also set these backend environment variables:

- `PlatformAdmin__Username=owner`
- `PlatformAdmin__Password=<local-only secret>`

Keep them only in your ignored local `infra/.env` or your shell environment. Do not commit them.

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
   - forward `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET_SERVICE_EVIDENCE`, `PlatformAdmin__Username`, and `PlatformAdmin__Password` to the backend when they exist in `infra/.env` or the current shell environment
   - enable development seeding
   - start the frontend dev server

If you want the new evidence flow, company logo upload, and `/admin` flow to work end-to-end in local development, add the Supabase and platform-admin variables to your local `infra/.env` or set them in the shell before `dotnet run`.

If you only want the backend, you can run this from `backend/src/AirSolutions.Api` after PostgreSQL is up:

`dotnet run`

Seeded development accounts:

- admin user: `admin` / `admin1234`
- technician user: `tecnico` / `tec1234`

If you want a clean local database, run `./scripts/db-reset.ps1` first.

## Local evidence flow summary

The technician evidence flow now works like this:

- `En Camino -> Trabajando` requires at least 1 start photo
- `Trabajando -> Completado` requires at least 1 completed photo
- maximum 2 start photos and 2 completed photos per appointment
- images are compressed client-side before upload to:
  - WebP
  - quality `0.8`
  - max dimensions `1280x1280`
  - max size `2 MB`
- evidence files are stored in Supabase Storage under:
  - `evidences/{serviceId}/start/{file}.webp`
  - `evidences/{serviceId}/completed/{file}.webp`
- the service detail gallery loads signed URLs on demand from the backend
- gallery items can now be deleted from the popup, which removes them from both Supabase Storage and the app database
