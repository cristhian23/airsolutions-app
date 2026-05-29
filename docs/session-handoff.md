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
- "hay un archivo de features.txt en la raiz del proyecto. Quiero lo leas esos cambios y me digas que piensas antes de aplicarlos"
- "me gustan tus sugerencias, hazlas"
- "quiero que uses los iconos que te puse en la carpeta de iconos ws-icono y call-icono"
- "Quisiera que uses mi logo de la empresa en la parde del banner de arriba"
- "prefiero que dejes el logo a la izquiera y que el mensaje que haya sea un Buenos días / Buenas tardes / Buenas noches"
- "EN el detalle del servicio en ves de decir telefono del cliente que diga Contacto del cliente"
- "cuando se presiona el boton de notificaicones y se entra a esa seccion no veo boton para volver atras"

GOAL
----
Resume from the now-working production deployment baseline plus the latest frontend UX/branding pass: Railway PostgreSQL is provisioned and restored, the Railway backend is live, Vercel is wired to it, the frontend PWA icon/default app icon setup is working, and the current UI now reflects the latest mobile-first service workflow refinements.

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
- Repaired corrupted icon assets after manual replacement and added Next App Router native icon files:
  - `frontend/airsolutions-web/app/icon.png`
  - `frontend/airsolutions-web/app/apple-icon.png`
- Removed the legacy `app/favicon.ico` path that was causing the old/wrong icon to keep appearing.
- Verified the frontend build passes with the repaired icon assets and explicit Next icon routes.
- Discussed the next product feature direction: web push notifications so a logged-in technician can receive a mobile notification when a service is assigned.
- Applied a larger mobile-first frontend refinement pass based on `features.txt` and subsequent user feedback.
- Swapped the frontend brand accent from the old green to the requested blue tones:
  - primary: `rgba(21, 83, 160)` / `#1553a0`
  - secondary: `rgba(90, 159, 214)` / `#5a9fd6`
- Updated PWA/browser theme color metadata to match the new brand color.
- Added a home-screen status filter for the service list with an all-states option.
- Made the technician “Próximo trabajo” card clickable and improved its contrast/legibility.
- Tightened technician progression so a pending service must move to `Confirmado` before `En Camino`.
- Improved service detail UX:
  - removed the raw service id from the subtitle
  - added visible scheduled date/time
  - removed the visible coordinates text label
  - kept the map button when coordinates exist
  - turned customer contact into a centered mobile-friendly action block
  - added WhatsApp and phone actions using dedicated PNG icons
- Normalized `EnCamino` to display as `En Camino` in the UI.
- Made notifications navigate directly to the related service when `appointmentId` is present.
- Added a visible “Volver a la agenda” action in notifications.
- Reworked the shared app header:
  - company logo now renders from frontend public assets
  - logo position and sizing were refined per user feedback
  - greeting now changes by time of day (`Buenos días`, `Buenas tardes`, `Buenas noches`)
  - the logged-in user name is shown in the header
  - notifications button was enlarged slightly
- Copied the required visual assets into the frontend public tree for runtime use:
  - `frontend/airsolutions-web/public/brand/logo.png`
  - `frontend/airsolutions-web/public/actions/ws-icono.png`
  - `frontend/airsolutions-web/public/actions/call-icono.png`
- Verified the frontend repeatedly with `lsp_diagnostics` and successful `npm run build` runs using local `API_UPSTREAM_ORIGIN`.
- Verified local startup still works after the UI changes:
  - frontend returned 200 on `http://localhost:3000`
  - backend returned 200 on `http://localhost:5098/api/health/ready`
- Added support for storing and using a direct Google Maps link per service appointment.
- Extended backend appointment contracts and persistence for `MapLink`:
  - `ServiceAppointment` now includes nullable `MapLink`
  - `AirSolutionsDbContext` maps `MapLink` with `HasMaxLength(2000)`
  - EF migration `20260525222653_AddAppointmentMapLink` adds the column to `service_appointments`
- Updated backend appointment create/update validation so map links are optional but, when provided, must be valid URLs.
- Updated frontend appointment flows to support direct Google Maps links:
  - appointment create/edit form now accepts and previews a Google Maps link
  - appointment payloads normalize and send `mapLink`
  - service detail prefers the direct map link over generated coordinate URLs when present
- Verified local database/runtime state for the new schema change:
  - local `service_appointments` already contains the `MapLink` column
  - local startup still works after the appointment map-link changes
  - frontend returned 200 on `http://localhost:3000`
  - backend returned 200 on `http://localhost:5098/api/health/ready`
- Tightened login username handling so authentication is now case-insensitive while still trimming surrounding spaces.
- Added an EF migration to enforce case-insensitive uniqueness at the PostgreSQL level:
  - `users.Username` now uses `citext`
  - the migration fails fast if duplicate usernames already exist differing only by letter case
- Added an offline `AirSolutions.DbTools` CLI for production-safe data operations without enabling development seeding:
  - `wipe` truncates EF-mapped app tables without touching `__EFMigrationsHistory`
  - `seed-people` inserts or updates customers and technicians from JSON
  - `upsert-users` creates or updates the `admin` and `tecnico` login accounts using the same password hasher as the API
- Added backend tests covering the case-insensitive login path and the new DbTools command behavior.
- Switched the tracked development launch profile back to `SeedData__Enabled=false`; local all-in-one startup still enables seeding through `scripts/dev.ps1` when explicitly needed.
- Intentionally did **not** keep the temporary wrapper PowerShell scripts for DbTools in the tracked branch; the supported interface is the `dotnet run --project backend/src/AirSolutions.DbTools -- ...` command line.
- Added customer-level Google Maps link support end-to-end:
  - `Customer` now includes optional `MapLink`
  - EF migration `20260529213634_AddCustomerMapLink` adds the column to `customers`
  - customer DTOs and `/api/customers` responses now expose `MapLink`
- Added a small admin customer management flow in the frontend:
  - admin can open a dedicated customer sheet from the home dashboard
  - admin can create and update customers with name, phone, and optional Google Maps link
  - customer map links are validated with the same Google Maps URL rules used for appointments
  - customer management now follows the effective-role/view-as behavior used elsewhere in the app, so viewing as technician hides and blocks those admin actions consistently
- Updated the appointment creation/edit flow so selecting a customer auto-fills the service `mapLink` from that customer when available.
- Added admin-only appointment deletion for scheduled services:
  - new `DELETE /api/appointments/{id}` endpoint
  - deletion is blocked for `Completado` and `Cancelado`
  - related notifications are unlinked from the deleted appointment so the notifications UI does not keep broken deep links
- Added backend tests covering customer create/update behavior and the admin-only appointment deletion flow.
- Re-verified the latest customer and delete-service work with successful backend tests, clean diagnostics, successful frontend production build with `API_UPSTREAM_ORIGIN`, and local startup checks returning 200 for backend/frontend.

CURRENT STATE
-------------
- The repo is locally runnable and the deployed MVP is now online through Vercel + Railway.
- Railway PostgreSQL contains the restored app data.
- Railway backend is publicly reachable and Vercel is configured to route `/api/*` to it.
- The frontend now has explicit manifest and Apple icon metadata, install icon assets under `public/pwa/`, and Next-native app icon routes for default mobile/PWA icon behavior.
- The frontend now also includes the latest branded UX pass for technician/admin daily use:
  - blue brand palette instead of the old green accent
  - clickable next job card
  - home list filtering by service status
  - improved service detail contact actions and date/time visibility
  - direct navigation from notifications into service detail
  - shared header with company logo, greeting, and logged-in user name
- Appointments now support a direct Google Maps link in both persistence and UI, while still falling back to coordinates when a direct link is not present.
- Login now tolerates username case differences consistently in both the API query path and PostgreSQL persistence.
- The repo now includes a production-oriented offline DbTools CLI for customer, technician, and login-user data maintenance.
- Customers now support a reusable optional Google Maps link that can seed new appointment map links automatically.
- Admins now have a lightweight in-app customer management sheet plus the ability to delete non-finalized scheduled services.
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
- If the next feature is technician mobile alerts, implement web push notifications end-to-end:
  - service worker in the frontend
  - push subscription storage tied to the authenticated technician
  - backend send flow triggered when a service is assigned to a technician
  - VAPID/web-push configuration and a manual test notification path
- Run a quick visual/manual smoke test on a real phone for:
  - header logo/greeting layout
  - service detail contact block centering
  - WhatsApp and call deep links
  - notification back-navigation and deep linking
- Confirm the latest appointment map-link migration is also applied in Railway/production after this local branch is pushed/deployed.
- Apply the new `EnforceCaseInsensitiveUniqueUsernames` migration in Railway/production and verify no legacy duplicate usernames block it.
- Apply the new `AddCustomerMapLink` migration in Railway/production before relying on customer-level map links there.
- Decide whether the next production data load should use the new DbTools JSON flow for customers/technicians and the companion login upsert command.
- Manually smoke-test the new admin customer sheet and the delete-service path in a browser session to confirm the intended UX around map-link autofill and destructive confirmation.

KEY FILES
---------
- `backend/src/AirSolutions.Api/Program.cs` - now loads `infra/.env` only in Development if no connection string is already configured
- `backend/src/AirSolutions.Api/Properties/launchSettings.json` - Development launch profile with `SeedData__Enabled=true` and no tracked DB password
- `backend/src/AirSolutions.Api/Controllers/AuthController.cs` - login lookup now trims and matches usernames case-insensitively
- `backend/src/AirSolutions.Api/Validation/GoogleMapsLinkValidator.cs` - shared Google Maps URL validation/normalization for appointments and customers
- `backend/src/AirSolutions.Api/Controllers/CustomersController.cs` - admin customer list/create/update endpoints now include `MapLink`
- `backend/src/AirSolutions.Api/Properties/launchSettings.json` - Development launch profile with `SeedData__Enabled=false` and no tracked DB password
- `backend/src/AirSolutions.Infrastructure/Persistence/DevelopmentDataSeeder.cs` - dev seeded app users now aligned to `admin/admin1234` and `tecnico/tec1234`
- `backend/src/AirSolutions.Domain/Entities/Customer.cs` - customer entity now includes optional `MapLink`
- `backend/src/AirSolutions.Application/Contracts/AppointmentDtos.cs` - customer contracts now include create/update requests plus `MapLink` in responses
- `backend/src/AirSolutions.Infrastructure/Persistence/Migrations/20260529213634_AddCustomerMapLink.cs` - migration adding `MapLink` to `customers`
- `scripts/dev.ps1` - local all-in-one startup flow for DB + backend + frontend
- `scripts/db-reset.ps1` - local PostgreSQL reset helper using `infra/.env`
- `infra/.env.example` - local DB variable template
- `docs/local-environment.md` - updated local run instructions
- `docs/data-operations.md` - production-safe DbTools usage for wiping, seeding people, and upserting login users
- `docs/production-runtime.md` - updated Vercel + Railway deployment contract
- `docs/session-handoff.md` - latest deployment/PWA continuation state
- `backend/src/AirSolutions.DbTools/` - offline CLI for production-safe database maintenance flows
- `backend/tests/AirSolutions.Api.Tests/DbTools/` - coverage for wipe, seed-people, and upsert-users commands
- `frontend/airsolutions-web/next.config.ts` - requires `API_UPSTREAM_ORIGIN` in production builds and rewrites `/api/*`
- `frontend/airsolutions-web/lib/config.ts` - production defaults to same-origin `/api`
- `frontend/airsolutions-web/app/manifest.ts` - installable manifest icon entries
- `frontend/airsolutions-web/app/layout.tsx` - explicit Next metadata icons including Apple touch icon
- `frontend/airsolutions-web/app/icon.png` - default Next App Router app icon route
- `frontend/airsolutions-web/app/apple-icon.png` - default iOS/Apple app icon route
- `frontend/airsolutions-web/public/pwa/` - PWA icon assets used by the manifest and iOS metadata
- `frontend/airsolutions-web/components/app-shell.tsx` - shared header with company logo, greeting, logged-in user name, and notifications entry
- `frontend/airsolutions-web/components/home-screen.tsx` - home list filter, next-job card, and technician/admin dashboard adjustments
- `frontend/airsolutions-web/components/customer-form-sheet.tsx` - admin customer management UI for create/update and saved map links
- `frontend/airsolutions-web/components/appointment-form-sheet.tsx` - appointment create/edit UI including direct Google Maps link input, preview, and customer-based autofill
- `frontend/airsolutions-web/app/servicios/[id]/page.tsx` - service detail contact actions, schedule display, map button, status actions, and admin-only delete action
- `frontend/airsolutions-web/app/notificaciones/page.tsx` - deep-linkable notifications and back-navigation
- `frontend/airsolutions-web/components/status-badge.tsx` - UI label/visual state presentation
- `frontend/airsolutions-web/components/service-card.tsx` - service list time formatting
- `frontend/airsolutions-web/lib/appointment-utils.ts` - allowed status transitions and UI display mapping for statuses
- `frontend/airsolutions-web/lib/location-utils.ts` - coordinate parsing plus Google Maps URL/link validation helpers
- `frontend/airsolutions-web/lib/contact-utils.ts` - safe phone normalization and WhatsApp/tel URL generation
- `frontend/airsolutions-web/lib/api.ts` - appointment payload normalization for `mapLink`
- `backend/src/AirSolutions.Api/Controllers/AppointmentsController.cs` - appointment create/update validation and persistence for `MapLink`
- `backend/src/AirSolutions.Application/Contracts/AppointmentDtos.cs` - appointment DTOs now include `MapLink`
- `backend/src/AirSolutions.Domain/Entities/ServiceAppointment.cs` - domain entity now includes `MapLink`
- `backend/src/AirSolutions.Infrastructure/Persistence/AirSolutionsDbContext.cs` - EF model config for `MapLink`
- `backend/src/AirSolutions.Infrastructure/Persistence/Migrations/20260525222653_AddAppointmentMapLink.cs` - migration adding `MapLink` to `service_appointments`
- `frontend/airsolutions-web/public/brand/` - runtime-served company branding assets
- `frontend/airsolutions-web/public/actions/` - runtime-served action icons for WhatsApp/call

IMPORTANT DECISIONS
-------------------
- Keep the app users as:
  - `admin / admin1234`
  - `tecnico / tec1234`
- Keep username uniqueness case-insensitive at the database layer so `admin`, `Admin`, and `ADMIN` cannot coexist.
- Do not reintroduce a tracked local DB password just to make `dotnet run` easy.
- Use Development-only loading of `infra/.env` instead.
- Keep development seeding opt-in; `dotnet run` from the API launch profile should not reseed data by default.
- Keep Vercel frontend same-origin through `/api` rewrite to Railway.
- Do not set `NEXT_PUBLIC_API_BASE_URL` in Vercel unless intentionally overriding the same-origin production path.
- Keep production seeding disabled.
- Keep the backend Railway connection string in Npgsql `Host=...;Port=...;Database=...` format instead of a raw PostgreSQL URI.
- Prefer Railway service-variable references for secrets instead of hardcoding DB credentials in backend env vars.
- Prefer the tracked `AirSolutions.DbTools` CLI over ad-hoc SQL inserts for production customer, technician, and login-user maintenance.
- Keep the repaired PNG icon assets as the source of truth for mobile/PWA icons; do not reintroduce the old `app/favicon.ico`.
- Keep the repo-root `iconos/` directory as a local source/staging area only; the running app should consume copied assets from `frontend/airsolutions-web/public/brand/` and `frontend/airsolutions-web/public/actions/`.
- Keep the WhatsApp and call actions visible in the service detail UI as explicit mobile-first buttons, with contact text still visible.
- Keep technician progression linear from `Pendiente` → `Confirmado` → `En Camino` → `Trabajando` → `Completado`.
- Keep direct map links optional; when present, prefer them over generated coordinate URLs in the UI.
- Keep customer `MapLink` as a reusable default for new appointments, but continue storing the final chosen `mapLink` on the appointment itself.
- Keep appointment deletion restricted to admins and only for non-finalized scheduled services; do not allow deleting completed/cancelled records.
- If push notifications are added later, do not cache authenticated API flows in the service worker.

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
- The app now also exposes Next-native icon routes through `app/icon.png` and `app/apple-icon.png`; these were needed because some browsers/devices were not honoring the earlier manifest-only setup consistently.
- The icon source files under repo-root `iconos/` are still just a scratch/staging area and should not be treated as deployed app assets.
- The latest frontend pass intentionally copied selected source assets from repo-root `iconos/` into frontend `public/` for runtime use; future logo/action icon replacements should update the runtime copies too.
- The repo still has other local modifications from prior work until they are committed; check git status before assuming the handoff matches `origin/main`.
- The latest local-only app changes add `MapLink` support end-to-end; the local database already reflects that schema change, but production still depends on the new migration being included in the deployed revision.
- The latest local backend changes also add case-insensitive username enforcement plus an offline DbTools maintenance path; the tracked approach intentionally excludes temporary wrapper scripts.
- The latest local changes also add a customer-management path and scheduled-service deletion path; production will need the customer `MapLink` migration before that part is fully usable there.

TO RESUME TOMORROW
------------------
- Tell the assistant: "Lee docs/session-handoff.md y sigamos desde producción."
- Then continue with one of:
  1. rotating Railway DB credentials safely
  2. smoke-testing production login/session behavior
  3. validating Add-to-Home-Screen / PWA install behavior on mobile
   4. implementing technician push notifications for new service assignments
   5. adding a service worker if full offline/PWA behavior becomes a requirement
   6. running final production/mobile UX validation on the refreshed branded UI
   7. confirming the new appointment `MapLink` migration is applied in Railway/production
