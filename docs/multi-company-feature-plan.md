# Multi-company feature plan

## Purpose

This document captures the agreed phase-1 design for turning AirSolutions into a multi-company SaaS without losing the current product behavior. It is meant to be the single restart point for the next implementation session.

## Implementation progress

### Completed slices

- ~~Create `Companies` and establish the company root model.~~
- ~~Add `CompanyId` to the auth boundary and change login to `companySlug + username + password`.~~
- ~~Store `CompanyId`, `CompanyName`, and `CompanySlug` in the authenticated session/claims.~~
- ~~Restrict `view as technician` to technicians from the same company.~~
- ~~Backfill and seed the initial `AirSolutions` company for local/test flows.~~
- ~~Scope operational backend data by company for customers, technicians, appointments, notifications, notes, status events, and evidences.~~
- ~~Add same-company admin user management for creating admins and technicians inside the current company.~~
- ~~Add a minimal current-app admin UI for same-company user creation and listing.~~
- ~~Add a separate owner-only `/admin` auth flow and minimal platform UI for creating companies, toggling company status, and provisioning the first admin.~~
- ~~Invalidate existing company sessions after a company is deactivated.~~
- ~~Add technician creation audit fields so same-company admin-created technicians persist `CreatedAt` and `CreatedBy`.~~
- ~~Add self password change for logged-in technician/admin users.~~
- ~~Add same-company admin password reset and user activation/deactivation rules, including primary-admin restrictions for admin targets.~~
- ~~Allow the platform `/admin` panel to activate/deactivate company admins without deleting them.~~

### Next planned slice

- Harden the platform-admin slice.
- Start with the minimum follow-up scope:
  - document the required platform admin credentials/setup path clearly
  - add basic audit logging for company create / activate / deactivate actions
  - decide whether you also want audit metadata for password resets and user deactivations beyond the current credential/session behavior
- Keep platform auth fully separate from normal company-admin behavior.

### Resume-from-here note

If work is interrupted right now, the next step is: **harden the `/admin` platform flow with setup documentation plus basic audit logging**.

## Product intent

- One AirSolutions platform will serve multiple air-service companies.
- Each company must have its own isolated admins, technicians, customers, appointments, notifications, evidence, and operational history.
- The system should remain a shared application and shared database, but with strict row-level isolation by company.

## Confirmed decisions

- Use `Company` / `CompanyId` as the business and technical naming.
- Treat the architecture as multi-tenant conceptually, but do not use `Tenant` naming in the app model.
- Add a root `Companies` table.
- Use one shared database and one shared schema.
- Enforce company isolation through `CompanyId` on operational data.
- A user belongs to exactly one company in phase 1.
- Login format will be `companySlug + username + password`.
- The initial company for backfill is `AirSolutions`.
- A company admin can create technicians and other admin users for the same company.
- The service catalog remains global for now.
- New companies will be created from a simple owner-only platform UI.
- The preferred owner route is `/admin`.

## Phase-1 objective

Phase 1 is about safe isolation first, not advanced SaaS polish. At the end of this phase, the app should support multiple companies in the same deployment while preventing cross-company data access.

## Phase-1 scope

### In scope

- `Companies` root entity
- multi-company login
- `CompanyId` propagation through auth/session
- backend filtering and authorization by company
- admin maintenance within a company
- onboarding flow for creating a company and its first admin
- company scoping for existing operational entities

### Out of scope for now

- self-signup for new companies
- public onboarding
- advanced branding per company
- per-company service catalog
- one user belonging to multiple companies
- billing/subscriptions
- subdomain-based tenancy

## Data model direction

### New root entity

`Companies`

Suggested minimum fields:

- `Id`
- `Name`
- `Slug`
- `IsActive`
- `CreatedAt`

Nice-to-have later, but not required for phase 1:

- `PrimaryColor`
- `LogoUrl`
- `ContactPhone`

### Entities that must carry `CompanyId`

- `UserAccount`
- `Technician`
- `Customer`
- `ServiceAppointment`
- `NotificationRecord`
- `AppointmentNote`
- `ServiceStatusEvent`
- `AppointmentEvidence`

Also plan for future company scoping of:

- `PushSubscription`
- `CompanyBranding`
- `CompanySettings`

### Data rule

Every operational record must answer this question clearly: which company owns it?

## Isolation and security rules

- The backend must derive `CompanyId` from the authenticated user session, never from frontend input.
- Every list, detail, create, update, delete, and status transition must be scoped by `CompanyId` first.
- Company admins must never see or act on data from another company.
- Technicians must only operate inside their own company and on their own assigned work.
- `View as technician` must only allow impersonation of technicians from the same company.
- Cross-company references must be blocked explicitly.

### Critical validation rules

- Creating an appointment must verify that the chosen customer belongs to the same `CompanyId`.
- Assigning a technician must verify that the technician belongs to the same `CompanyId`.
- Opening appointment details must verify that the appointment belongs to the authenticated company.
- Editing a customer must verify that the customer belongs to the authenticated company.
- Creating additional admins or technicians must force the creator's `CompanyId` automatically.
- Notifications must always be filtered by company.

## Login and session model

### Login input

- `companySlug`
- `username`
- `password`

### Session / claims should contain

- `UserId`
- `Role`
- `CompanyId`
- `CompanySlug`
- `TechnicianId` when applicable

### Why this matters

The current single-company style would break once different companies want to keep common usernames like `admin` or `tecnico`. Company-aware login avoids that collision cleanly.

## Uniqueness direction

- Username uniqueness should become company-scoped, not global.
- The practical rule is `CompanyId + normalized username` must be unique.
- Any customer or technician uniqueness rules should be reviewed and moved to company scope where appropriate.

## Current-data migration strategy

Because the app is single-company today, migration should happen in controlled steps:

1. Create the `Companies` table.
2. Insert the initial company record:
   - `Name = AirSolutions`
   - `Slug = airsolutions`
3. Add nullable `CompanyId` to the affected tables.
4. Backfill all current records into the initial company.
5. Make `CompanyId` required.
6. Add the final indexes and foreign keys.

This keeps today's data working while preparing the schema for real company isolation.

## Role model

### Platform admin

This is the owner-level role for the platform.

Expected responsibilities:

- create companies
- edit companies
- activate/deactivate companies
- create the first admin of each company
- view the list/state of companies

This role is intentionally separate from normal company admins.

### Company admin

Can:

- view only data from their company
- create and edit technicians from their company
- create other admin users for their company
- create and edit customers from their company
- create and manage services for their company
- use `view as technician` only within their company

Cannot:

- create a new company
- choose another company while creating users
- move users across companies
- access records from another company, even if they know the IDs

### Technician

Can:

- see only their services in their company
- update operational workflow only inside their company
- interact only with notifications and data that belong to their company context

## Onboarding flow

The agreed onboarding is two-layered: owner creates the company, then the company manages itself.

### Step 1: owner enters `/admin`

This is the platform-only UI for you.

Expected capabilities:

- list companies
- create company
- activate/deactivate company
- see the main admin for each company

### Step 2: create a company

Minimum form:

- `Company Name`
- `Company Slug`
- `IsActive`

Initial validations:

- slug must be unique
- name must not be empty
- slug should be lowercase and URL-safe

### Step 3: create the first admin in the same flow

Fields:

- `username`
- `password`
- optional display name
- role fixed to admin
- `CompanyId` assigned automatically from the newly created company

Rule: the first admin never chooses a company manually.

### Step 4: deliver credentials

The customer company signs in with:

- `companySlug`
- `username`
- `password`

### Step 5: first company-admin login

Once inside, that admin can:

- create technicians
- create other admins for the same company
- create customers
- create appointments/services

They cannot:

- create companies
- switch companies
- administer another company's records

### Step 6: internal company setup

Recommended first actions for each company admin:

1. create technicians
2. create additional admins if needed
3. create customers
4. create and assign services

## Recommended implementation order

### Stage A: database

1. ~~Create `Companies`.~~
2. ~~Add `CompanyId` to scoped tables.~~
3. ~~Backfill current data into `AirSolutions`.~~
4. ~~Add constraints, indexes, and foreign keys.~~

### Stage B: auth

1. ~~Change login to accept `companySlug`.~~
2. ~~Resolve the authenticated company during login.~~
3. ~~Store `CompanyId` in session/claims.~~
4. ~~Reject login when the company is inactive.~~

### Stage C: backend isolation

1. ~~Scope every relevant endpoint by `CompanyId`.~~
2. ~~Add cross-company validation checks.~~
3. ~~Restrict `view as technician` to same-company technicians.~~

### Stage D: current frontend adaptation

1. ~~Update the login UI.~~
2. ~~Make admin screens show only same-company data.~~
3. ~~Add same-company admin maintenance for technicians and admins.~~

### Stage E: platform admin UI

1. ~~Build `/admin` company management.~~
2. ~~Add create-company + first-admin flow.~~
3. ~~Add activate/deactivate controls.~~

## Endpoint groups that will require review

- auth/login and session endpoints
- view-as-technician flow
- technicians endpoints
- customers endpoints
- appointments endpoints
- notifications endpoints
- technician-location endpoints
- any evidence, note, or status-event flows tied to appointments

## Main risks

- forgetting a `CompanyId` filter on a query
- allowing cross-company foreign-key usage in create/update flows
- keeping login unique only by username
- leaving notifications or evidence outside the company boundary
- mixing platform-admin concerns with company-admin concerns

## Current next step

The next implementation session should start with platform-admin hardening, not more company-admin changes.

Recommended next slice:

1. document secure platform-admin setup and required credentials/env path
2. add basic audit logging for platform company actions
3. verify normal company-admin flows remain isolated from platform-owner flows

## Resume point

If resuming this feature tomorrow, start from this file first and treat it as the source of truth for the agreed phase-1 design and current progress state.
