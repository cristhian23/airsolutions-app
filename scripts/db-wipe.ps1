param(
  [Parameter(Mandatory = $false)]
  [string]$ConnectionString = $env:ConnectionStrings__AirSolutionsDb,

  [Parameter(Mandatory = $true)]
  [string]$Confirm
)

if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
  throw "Missing connection string. Pass -ConnectionString or set ConnectionStrings__AirSolutionsDb."
}

$env:ConnectionStrings__AirSolutionsDb = $ConnectionString

dotnet run --project backend/src/AirSolutions.DbTools -- wipe --confirm $Confirm
