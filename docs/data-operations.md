# Data operations

## Migration strategy

For the current MVP, relational databases run EF Core migrations automatically on API startup.

- Source of truth: `backend/src/AirSolutions.Infrastructure/Persistence/Migrations/`
- Runtime behavior: `backend/src/AirSolutions.Api/Program.cs`
- Railway production connection string: `ConnectionStrings__AirSolutionsDb`

This is acceptable for the current MVP because the app runs as a single deployable API service. If you later scale to more instances or want stricter release control, move migrations into a dedicated pre-deploy job.

## CI decision for migration drift

For the current MVP, CI intentionally does **not** enforce a migration drift check.

- The API already auto-applies EF Core migrations on startup for relational databases.
- The current step-5 CI baseline is limited to backend restore/build/test plus frontend lint/build.
- There is no repo-level EF tooling or release job yet that would make a drift check low-friction and trustworthy in CI.

Revisit this when one of these becomes true:

- migrations move out of app startup into a dedicated release/pre-deploy step
- multiple environments or instances make schema drift more operationally risky
- the repo adds an explicit EF toolchain/check flow that can run deterministically in CI

## Development seeding

Development seed data is now **explicitly opt-in**.

- Environment: `ASPNETCORE_ENVIRONMENT=Development`
- Required flag: `SeedData__Enabled=true`

Without that flag, the development seeder refuses to run.

Local dev uses this automatically through `scripts/dev.ps1`.

Seeded local users:

- admin user: `admin` / `admin1234`
- technician user: `tecnico` / `tec1234`

Re-running the seeder is intentionally idempotent for records, but it also resets the seeded users back to the documented development credentials and roles.

## Railway PostgreSQL recovery paths

Railway gives you two different recovery models:

### 1. Volume backups

- Can be manual or scheduled
- Restore happens by preparing a new volume and redeploying the service
- Restore stays inside the same Railway project and environment
- Wiping a volume deletes its backups

Use this when you want to roll the current database service back to a previous stored state.

### 2. Point-in-Time Recovery (PITR)

- Restores to a **new sibling Postgres service**
- Does not modify the current service automatically
- Requires a manual cutover after restore
- PITR coverage only starts after PITR has been enabled and base backups exist

Use this when you need a safer recovery path that does not immediately replace the live database.

## Backup script

Use `scripts/db-backup.ps1` with a Railway `DATABASE_URL`:

```powershell
.\scripts\db-backup.ps1 -DatabaseUrl $env:DATABASE_URL
```

This creates a custom-format `.dump` file under `backups/`.

Requirements:

- `pg_dump` available in `PATH`
- valid PostgreSQL connection URI

## Restore script

Use `scripts/db-restore.ps1` to restore into a target database:

```powershell
.\scripts\db-restore.ps1 -DatabaseUrl $env:DATABASE_URL -BackupPath "backups/airsolutions-20260518-120000.dump" -Force
```

Warning: this restore flow is destructive. The script runs `pg_restore --clean --if-exists`, which drops existing objects in the target database before restoring the dump.

Requirements:

- `pg_restore` available in `PATH`
- target database connection URI
- dump file created by the backup script

## Operational guidance

- Never run development seeding in production
- Keep Railway backups enabled even if you also take manual dumps
- Prefer PITR when you need a safer restore and manual cutover path
- Test restore into a non-production database before trusting a backup strategy
- The API currently fails fast on startup if migrations cannot run or the database is unavailable
