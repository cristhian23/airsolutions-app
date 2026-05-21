$envFilePath = "infra/.env"

if (-not (Test-Path -LiteralPath $envFilePath)) {
  throw "Missing $envFilePath. Copy infra/.env.example to infra/.env and set your local database credentials first."
}

$envValues = @{}
foreach ($line in Get-Content -LiteralPath $envFilePath) {
  $trimmedLine = $line.Trim()

  if ([string]::IsNullOrWhiteSpace($trimmedLine) -or $trimmedLine.StartsWith('#')) {
    continue
  }

  $parts = $trimmedLine -split '=', 2
  if ($parts.Length -ne 2) {
    continue
  }

  $envValues[$parts[0].Trim()] = $parts[1].Trim()
}

$requiredKeys = @(
  "AIRSOLUTIONS_DB_NAME",
  "AIRSOLUTIONS_DB_USER",
  "AIRSOLUTIONS_DB_PASSWORD"
)

foreach ($requiredKey in $requiredKeys) {
  if (-not $envValues.ContainsKey($requiredKey) -or [string]::IsNullOrWhiteSpace($envValues[$requiredKey])) {
    throw "Missing required key $requiredKey in $envFilePath."
  }
}

$connectionString = "Host=localhost;Port=5432;Database=$($envValues['AIRSOLUTIONS_DB_NAME']);Username=$($envValues['AIRSOLUTIONS_DB_USER']);Password=$($envValues['AIRSOLUTIONS_DB_PASSWORD'])"

docker compose --env-file $envFilePath -f "infra/docker-compose.yml" up -d
Start-Process powershell -ArgumentList '-NoExit', '-Command', "`$env:ConnectionStrings__AirSolutionsDb='$connectionString'; `$env:SeedData__Enabled='true'; dotnet run --project 'backend/src/AirSolutions.Api'"
Start-Process powershell -ArgumentList '-NoExit', '-Command', 'npm run dev --prefix "frontend/airsolutions-web"'
