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

$optionalBackendKeys = @(
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_BUCKET_SERVICE_EVIDENCE",
  "PlatformAdmin__Username",
  "PlatformAdmin__Password"
)

foreach ($requiredKey in $requiredKeys) {
  if (-not $envValues.ContainsKey($requiredKey) -or [string]::IsNullOrWhiteSpace($envValues[$requiredKey])) {
    throw "Missing required key $requiredKey in $envFilePath."
  }
}

$connectionString = "Host=localhost;Port=5432;Database=$($envValues['AIRSOLUTIONS_DB_NAME']);Username=$($envValues['AIRSOLUTIONS_DB_USER']);Password=$($envValues['AIRSOLUTIONS_DB_PASSWORD'])"

$backendEnvironment = [ordered]@{
  "ConnectionStrings__AirSolutionsDb" = $connectionString
  "SeedData__Enabled" = "true"
}

foreach ($optionalBackendKey in $optionalBackendKeys) {
  $value = $null

  if ($envValues.ContainsKey($optionalBackendKey) -and -not [string]::IsNullOrWhiteSpace($envValues[$optionalBackendKey])) {
    $value = $envValues[$optionalBackendKey]
  }
  else {
    $processValue = [Environment]::GetEnvironmentVariable($optionalBackendKey)
    if (-not [string]::IsNullOrWhiteSpace($processValue)) {
      $value = $processValue
    }
  }

  if (-not [string]::IsNullOrWhiteSpace($value)) {
    $backendEnvironment[$optionalBackendKey] = $value
  }
}

$previousBackendEnvironment = @{}
foreach ($entry in $backendEnvironment.GetEnumerator()) {
  $previousBackendEnvironment[$entry.Key] = [Environment]::GetEnvironmentVariable($entry.Key, "Process")
  [Environment]::SetEnvironmentVariable($entry.Key, $entry.Value, "Process")
}

docker compose --env-file $envFilePath -f "infra/docker-compose.yml" up -d
Start-Process powershell -ArgumentList '-NoExit', '-Command', 'dotnet run --project "backend/src/AirSolutions.Api"'

foreach ($entry in $previousBackendEnvironment.GetEnumerator()) {
  [Environment]::SetEnvironmentVariable($entry.Key, $entry.Value, "Process")
}

Start-Process powershell -ArgumentList '-NoExit', '-Command', 'npm run dev --prefix "frontend/airsolutions-web"'
