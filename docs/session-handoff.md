HANDOFF CONTEXT
===============

USER REQUESTS (AS-IS)
---------------------
- "quisiera tener este mvp en produccion, analizando el proyecto que pasos me sugieress que deberia dar ahora?"
- "Vamos a resolver una por una tus sugerencias. Vamos solo con la primera \"Ahora mismo: bloquear riesgos de seguridad\""
- "la idea seria Frontend: Vercel gratis
Backend: Railway
DB: Railway PostgreSQL asi definemelo"
- "recuerda que la idea es un pwa. ya te dije con que arqutectura. Podemos comenzar con ese paso 2"
- "continuamos"
- "dale"

GOAL
----
Continue with the next production-readiness step for this AirSolutions MVP, starting from the current state where security, runtime/deploy shape, backend hardening, and data operations have already been implemented.

WORK COMPLETED
--------------
- I analyzed the repo and proposed a production-readiness sequence for the MVP.
- I completed step 1: removed committed secrets, replaced them with env-driven configuration, added env examples, and documented local environment setup.
- I completed step 2: defined and implemented the production runtime for a PWA frontend on Vercel with a Railway API and Railway PostgreSQL.
- I changed the frontend to use same-origin /api in production via Vercel rewrites instead of direct cross-origin browser calls.
- I added backend deployment/runtime support for Railway, including backend/Dockerfile and EF Core migrations.
- I completed step 3: backend hardening with real health endpoints, global exception handling using problem details, login rate limiting, HTTP logging baseline, HTTPS/HSTS in production, and safer forwarded-header handling.
- I completed step 4: data-story hardening with explicit opt-in dev seeding, backup/restore scripts, and database operations documentation.
- I ran verification after each major step; backend tests and frontend lint/build were passing at the end of the completed work.

CURRENT STATE
-------------
- The app is much closer to production readiness but is still best treated as staging-ready rather than fully public-production-ready.
- Completed areas: secrets/config hygiene, runtime architecture, backend hardening, and data operations/runbooks.
- The production architecture is Vercel for frontend, Railway for ASP.NET Core API, and Railway PostgreSQL.
- The frontend production contract is same-origin /api through Vercel rewrite to Railway.
- The backend currently auto-runs EF migrations on startup for relational databases; this was kept intentionally for the MVP.
- Dev seeding now requires SeedData__Enabled=true and should never be enabled in production.
- Remaining major productization work is CI/CD automation and, if the PWA matters fully, service worker + installable icon pack.

PENDING TASKS
-------------
- Next recommended step: implement step 5, quality automation / CI-CD.
- Add a real CI workflow that enforces dotnet test, frontend lint, and frontend build on every relevant change.
- Decide whether to include migration drift checks in CI.
- If continuing the PWA track afterward, add a proper installable icon set and a conservative service worker that never caches /api or auth-sensitive flows.
- Optional future hardening: move migrations out of app startup into a dedicated release/pre-deploy job once the MVP grows beyond its current simplicity.

KEY FILES
---------
- frontend/airsolutions-web/next.config.ts - Vercel rewrite contract for same-origin /api in production
- frontend/airsolutions-web/lib/config.ts - frontend API base URL behavior for dev vs production
- frontend/airsolutions-web/app/layout.tsx - PWA-related metadata baseline already added
- backend/Dockerfile - Railway container runtime for the API
- backend/src/AirSolutions.Api/Program.cs - central runtime, security, health, hardening, migration, and seeding behavior
- backend/src/AirSolutions.Api/GlobalExceptionHandler.cs - global problem-details exception pipeline
- backend/src/AirSolutions.Api/Health/DatabaseReadinessHealthCheck.cs - readiness check for database health
- backend/src/AirSolutions.Infrastructure/Persistence/DevelopmentDataSeeder.cs - dev-only seed logic with explicit opt-in guard
- docs/production-runtime.md - production runtime contract for Vercel + Railway + Railway Postgres
- docs/data-operations.md - migration, seeding, backup, and restore runbook

IMPORTANT DECISIONS
-------------------
- I chose Vercel + Railway + Railway PostgreSQL as the production runtime because it is the best MVP cost/speed tradeoff for this repo.
- I chose same-origin /api via Vercel rewrite because the app uses cookie auth and a direct browser-to-Railway cross-origin model would be more fragile.
- I kept SameSite=Lax in production because same-origin is the intended browser access pattern.
- I kept EF Core migrations on startup for the MVP to avoid adding a more complex release job too early.
- I changed dev seeding to explicit opt-in so it cannot run accidentally just because Development is set.
- I added backup/restore scripts and docs instead of inventing a full automated DB ops system at this stage.

EXPLICIT CONSTRAINTS
--------------------
- "la idea seria Frontend: Vercel gratis
Backend: Railway
DB: Railway PostgreSQL asi definemelo"
- "recuerda que la idea es un pwa. ya te dije con que arqutectura. Podemos comenzar con ese paso 2"

CONTEXT FOR CONTINUATION
------------------------
- The next real step is step 5: CI/CD automation, not revisiting secrets/runtime/backend/data unless a regression is found.
- If resuming PWA work instead, do icon pack + manifest improvements first, then a conservative service worker.
- Do not reintroduce cross-origin API calls from the browser unless cookie and CORS strategy is intentionally redesigned.
- Do not enable SeedData__Enabled in production.
- docs/production-runtime.md and docs/data-operations.md are the main operational references created in this session.

TO RESUME TOMORROW
------------------
- Tell the assistant: "Lee docs/session-handoff.md y continuemos desde ahí."
- If you want to go straight to the next step, say: "Lee docs/session-handoff.md y arranquemos con el paso 5 de CI/CD."
