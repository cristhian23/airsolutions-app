param(
  [string]$DatabaseUrl = $env:DATABASE_URL,
  [string]$OutputPath = "backups/airsolutions-$(Get-Date -Format 'yyyyMMdd-HHmmss').dump"
)

if ([string]::IsNullOrWhiteSpace($DatabaseUrl)) {
  throw "DATABASE_URL is required. Set it from Railway PostgreSQL or pass -DatabaseUrl explicitly."
}

if (-not (Get-Command -Name "pg_dump" -ErrorAction SilentlyContinue)) {
  throw "pg_dump was not found in PATH. Install PostgreSQL client tools before running this script."
}

$parent = Split-Path -Parent $OutputPath
if (-not [string]::IsNullOrWhiteSpace($parent) -and -not (Test-Path -LiteralPath $parent)) {
  New-Item -ItemType Directory -Path $parent | Out-Null
}

pg_dump --format=custom --no-owner --no-privileges --file "$OutputPath" --dbname "$DatabaseUrl"
