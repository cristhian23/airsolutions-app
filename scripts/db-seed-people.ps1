param(
  [Parameter(Mandatory = $false)]
  [string]$ConnectionString = $env:ConnectionStrings__AirSolutionsDb,

  [Parameter(Mandatory = $true)]
  [string]$InputPath
)

if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
  throw "Missing connection string. Pass -ConnectionString or set ConnectionStrings__AirSolutionsDb."
}

if (-not (Test-Path -LiteralPath $InputPath)) {
  throw "Input JSON file not found: $InputPath"
}

$env:ConnectionStrings__AirSolutionsDb = $ConnectionString

dotnet run --project backend/src/AirSolutions.DbTools -- seed-people --input $InputPath
