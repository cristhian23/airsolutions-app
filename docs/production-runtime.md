# Production runtime

## Target architecture

- `frontend/airsolutions-web` deploys to **Vercel**
- `backend/src/AirSolutions.Api` deploys to **Railway**
- PostgreSQL runs on **Railway PostgreSQL**

## Frontend runtime contract

The PWA uses same-origin API calls in production.

In Vercel, set the project Root Directory to `frontend/airsolutions-web`.

- Browser requests go to `/api/*`
- Vercel rewrites `/api/*` to the Railway API upstream
- This keeps cookie authentication on the frontend origin and avoids cross-site browser cookie issues

### Vercel environment variables

- `API_UPSTREAM_ORIGIN=https://your-railway-api-domain`

Set that variable for every Vercel environment that must build successfully, including:

- `Production`
- `Preview`

Optional for local development only:

- `NEXT_PUBLIC_API_BASE_URL=http://localhost:5098/api`

Do **not** set `NEXT_PUBLIC_API_BASE_URL` in Vercel unless you intentionally want to override the same-origin `/api` production path.

## Backend runtime contract

The API requires these Railway environment variables:

- `ASPNETCORE_ENVIRONMENT=Production`
- `ConnectionStrings__AirSolutionsDb=<Railway PostgreSQL connection string>`
- `PlatformAdmin__Username=<owner username>`
- `PlatformAdmin__Password=<owner password>`
- `SUPABASE_URL=https://your-project.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY=<server-only secret>`
- `SUPABASE_BUCKET_SERVICE_EVIDENCE=service-evidence`

Do not commit any of those values to the repo. Set them directly in Railway.

Optional if you need direct cross-origin access outside the Vercel rewrite path:

- `AllowedOrigins=https://your-vercel-domain`

## Railway deployment notes

- Use `backend/Dockerfile` for the API service
- Railway must expose the backend publicly so Vercel can reach it
- The container binds automatically to Railway's injected `PORT`
- The API runs EF Core migrations automatically on startup when using a relational provider
- Production must **not** enable `SeedData__Enabled`

## Evidence storage runtime contract

Service evidence images are stored in a **private Supabase Storage bucket** and the backend is the only component that talks to Supabase directly.

The current backend storage adapter also uses those same backend-only Supabase credentials for company logo upload, so Vercel does not need any Supabase secret for branding uploads either.

- Bucket name: `service-evidence`
- Object paths:
  - `evidences/{serviceId}/start/{file}.webp`
  - `evidences/{serviceId}/completed/{file}.webp`
- The frontend does **not** need Supabase public keys for this flow
- The backend uploads evidence files, generates short-lived signed read URLs, and deletes files when an evidence record is removed

### Evidence behavior in production

- `En Camino -> Trabajando` requires at least one start evidence photo
- `Trabajando -> Completado` requires at least one completed evidence photo
- the service detail gallery loads evidence images lazily through signed URLs
- deleting an evidence from the gallery removes it from both Supabase Storage and the app database

Current guardrails:

- admins cannot create a brand-new appointment directly in `Trabajando` or `Completado`
- the delete endpoint blocks removing the last required evidence when that would leave the current appointment status invalid

Known hardening follow-up:

- the current delete flow still has a concurrency hardening opportunity if multiple deletes hit the same appointment at the same time

## Backend hardening baseline

- `/api/health` returns aggregate application health
- `/api/health/live` is the liveness endpoint
- `/api/health/ready` includes database readiness
- Unhandled exceptions return RFC7807-style problem details with a `traceId`
- Login is rate-limited server-side
- Production enables HSTS and HTTPS redirection
- Direct cross-origin browser access is not required by default; the intended production path is the Vercel same-origin rewrite

### Forwarded headers in production

By default, the API does **not** trust arbitrary `X-Forwarded-*` headers.

If you need explicit proxy trust in Railway, configure one of these:

- `ForwardedHeaders__KnownProxies__0=<ip>`
- `ForwardedHeaders__KnownNetworks__0=<cidr>`

Only if your platform setup makes exact proxy addresses impractical, you can opt in explicitly:

- `ForwardedHeaders__TrustAllForwarders=true`

Use that last option carefully, because it broadens trust for forwarded headers.

## PWA notes

- The app keeps its Next.js App Router manifest
- Production API requests stay same-origin through `/api`, which is safer for auth inside the installed PWA
- A dedicated service worker and full PWA icon pack can be added on top of this runtime contract without changing the hosting model

## Data operations

See `docs/data-operations.md` for migration, seeding, backup, and restore guidance.
