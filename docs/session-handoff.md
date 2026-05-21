HANDOFF CONTEXT
===============

USER REQUESTS (AS-IS)
---------------------
- "Lee docs/session-handoff.md y pero hice la parte 5 ya, sin querer sali de opencode y se perdio el contexto"
- "dejalo como estan esos users asi \" admin / admin1234 - tecnico / tec1234\""
- "ahora continua con lo que falte dela creacion de la db y recuerda poner los datos en el .env porque hare una prueba corriendo el app"
- "voy a enlazar mi proyecto en git con vercel, mira ver que tengo que actualizar en el repo"
- "bueno, ya puse el vercel hasta donde dijiste. Ahora vamos con railway"
- "mira lo de railway es que presenta fallas, ya vi su reporte. Cuando se arregle continuamos ma;anana"

GOAL
----
Resume from the now-working production deployment baseline: Railway PostgreSQL is provisioned and restored, the Railway backend is live, Vercel is wired to it, and the frontend PWA icon pack was integrated.

WORK COMPLETED
--------------
- Reconstructed the lost context by reading this handoff, the prior OpenCode session, and the current git working tree.
- Confirmed the more recent work after the old handoff was: real login, seeded app users, local DB/dev scripts, and deployment preparation.
- Confirmed the app-level seeded credentials were intentionally left as:
  - `admin / admin1234`
  - `tecnico / tec1234`
- Recreated the local PostgreSQL Docker container and verified it was accepting connections.
- Confirmed `infra/.env` exists locally and is being used for local PostgreSQL.
- Verified local startup works:
  - frontend returned 200 on `http://localhost:3000`
  - backend returned 200 on `http://localhost:5098/api/health/ready`
  - login `admin / admin1234` returned 200 against `/api/auth/login`
- Changed local backend development behavior so `dotnet run` can work without manually exporting DB variables:
  - removed the tracked local DB connection string from `backend/src/AirSolutions.Api/Properties/launchSettings.json`
  - kept `SeedData__Enabled=true` in launch settings for Development only
  - added Development-only loading of `infra/.env` in `backend/src/AirSolutions.Api/Program.cs`
- Updated local docs so the backend can be started from `backend/src/AirSolutions.Api` with just `dotnet run` once PostgreSQL is up.
- Reviewed repo secret exposure before linking Git to Vercel:
  - `.env` files remain ignored by git
  - no tracked real `.env` files were found
  - the tracked local DB password path in `launchSettings.json` was removed
- Updated deployment docs for Vercel:
  - Vercel project Root Directory must be `frontend/airsolutions-web`
  - `API_UPSTREAM_ORIGIN` is required for Vercel builds
  - `API_UPSTREAM_ORIGIN` should be set for both `Production` and `Preview`
  - `NEXT_PUBLIC_API_BASE_URL` should stay unset in Vercel so production uses same-origin `/api`
- Reviewed Railway startup shape:
  - `backend/Dockerfile` already binds to Railway's injected `PORT`
  - likely cause of `no healthy upstream` is backend startup failure from missing/invalid backend env vars or Railway-side incident, not a Docker port binding bug
- Provisioned Railway PostgreSQL and restored the local database dump into it.
- Fixed Railway deployment configuration issues:
  - build context/root needed to be the repo root while using `backend/Dockerfile`
  - the backend connection string in Railway had to use Npgsql key/value format, not a `postgresql://...` URI
- Confirmed Railway backend deployment came up successfully after fixing service variables.
- Confirmed Vercel now points to the live Railway backend through `API_UPSTREAM_ORIGIN` and the user reported production is working.
- Added a real installable PWA icon pack to the frontend under `frontend/airsolutions-web/public/pwa/` and wired it into both the manifest and Next metadata for iOS/Apple touch icon support.

CURRENT STATE
-------------
- The repo is locally runnable and the deployed MVP is now online through Vercel + Railway.
- Railway PostgreSQL contains the restored app data.
- Railway backend is publicly reachable and Vercel is configured to route `/api/*` to it.
- The frontend now has explicit manifest and Apple icon metadata plus install icon assets under `public/pwa/`.
- Local development remains convenient:
  - PostgreSQL can be run with Docker Compose using `infra/.env`
  - backend can run with `dotnet run` from `backend/src/AirSolutions.Api`
  - frontend can run with `npm run dev --prefix frontend/airsolutions-web`

PENDING TASKS
-------------
- Rotate the Railway PostgreSQL password because it was exposed during setup/debugging.
- Update the Railway backend variable references after password rotation if they are still hardcoded anywhere.
- Run a focused mobile install test on iPhone/Android to confirm the new icon pack and Add-to-Home-Screen behavior.
- If full PWA behavior matters beyond installability, add a dedicated service worker later without caching `/api` or auth-sensitive flows.

KEY FILES
---------
- `backend/src/AirSolutions.Api/Program.cs` - now loads `infra/.env` only in Development if no connection string is already configured
- `backend/src/AirSolutions.Api/Properties/launchSettings.json` - Development launch profile with `SeedData__Enabled=true` and no tracked DB password
- `backend/src/AirSolutions.Infrastructure/Persistence/DevelopmentDataSeeder.cs` - dev seeded app users now aligned to `admin/admin1234` and `tecnico/tec1234`
- `scripts/dev.ps1` - local all-in-one startup flow for DB + backend + frontend
- `scripts/db-reset.ps1` - local PostgreSQL reset helper using `infra/.env`
- `infra/.env.example` - local DB variable template
- `docs/local-environment.md` - updated local run instructions
- `docs/production-runtime.md` - updated Vercel + Railway deployment contract
- `docs/session-handoff.md` - latest deployment/PWA continuation state
- `frontend/airsolutions-web/next.config.ts` - requires `API_UPSTREAM_ORIGIN` in production builds and rewrites `/api/*`
- `frontend/airsolutions-web/lib/config.ts` - production defaults to same-origin `/api`
- `frontend/airsolutions-web/app/manifest.ts` - installable manifest icon entries
- `frontend/airsolutions-web/app/layout.tsx` - explicit Next metadata icons including Apple touch icon
- `frontend/airsolutions-web/public/pwa/` - PWA icon assets used by the manifest and iOS metadata

IMPORTANT DECISIONS
-------------------
- Keep the app users as:
  - `admin / admin1234`
  - `tecnico / tec1234`
- Do not reintroduce a tracked local DB password just to make `dotnet run` easy.
- Use Development-only loading of `infra/.env` instead.
- Keep Vercel frontend same-origin through `/api` rewrite to Railway.
- Do not set `NEXT_PUBLIC_API_BASE_URL` in Vercel unless intentionally overriding the same-origin production path.
- Keep production seeding disabled.
- Keep the backend Railway connection string in Npgsql `Host=...;Port=...;Database=...` format instead of a raw PostgreSQL URI.
- Prefer Railway service-variable references for secrets instead of hardcoding DB credentials in backend env vars.

EXPLICIT CONSTRAINTS
--------------------
- Frontend hosting: Vercel
- Backend hosting: Railway
- DB hosting: Railway PostgreSQL
- The app is intended to be used as a PWA.
- Local development must remain convenient while preventing accidental git exposure of local credentials.

CONTEXT FOR CONTINUATION
------------------------
- The earlier Railway blockers are resolved: the important fixes were the correct Docker build context and a valid Npgsql-style backend connection string.
- The production chain now depends on keeping Railway backend env vars and the Vercel upstream value in sync if the backend domain or DB credentials change.
- The repo-root `iconos/` directory was only a staging area for source assets; the app now serves icons from `frontend/airsolutions-web/public/pwa/`.
- The repo still has other local modifications from prior work until they are committed; check git status before assuming the handoff matches `origin/main`.

TO RESUME TOMORROW
------------------
- Tell the assistant: "Lee docs/session-handoff.md y sigamos desde producción."
- Then continue with one of:
  1. rotating Railway DB credentials safely
  2. smoke-testing production login/session behavior
  3. validating Add-to-Home-Screen / PWA install behavior on mobile
  4. adding a service worker if full offline/PWA behavior becomes a requirement
