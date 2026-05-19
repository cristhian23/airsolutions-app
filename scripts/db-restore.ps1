param(
  [string]$DatabaseUrl,
  [string]$BackupPath,
  [switch]$Force
)

if ([string]::IsNullOrWhiteSpace($DatabaseUrl)) {
  throw "DatabaseUrl is required. Pass a PostgreSQL connection URI for the target database."
}

if ([string]::IsNullOrWhiteSpace($BackupPath)) {
  throw "BackupPath is required. Pass the .dump file created by scripts/db-backup.ps1."
}

if (-not (Test-Path -LiteralPath $BackupPath)) {
  throw "Backup file '$BackupPath' was not found."
}

if (-not (Get-Command -Name "pg_restore" -ErrorAction SilentlyContinue)) {
  throw "pg_restore was not found in PATH. Install PostgreSQL client tools before running this script."
}

if (-not $Force) {
  throw "Restore is destructive because it uses --clean --if-exists. Re-run with -Force after confirming the target database is correct."
}

pg_restore --clean --if-exists --no-owner --no-privileges --dbname "$DatabaseUrl" "$BackupPath"
