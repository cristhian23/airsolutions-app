param(
  [Parameter(Mandatory = $false)]
  [string]$ConnectionString = $env:ConnectionStrings__AirSolutionsDb,

  [Parameter(Mandatory = $true)]
  [string]$TechnicianName,

  [Parameter(Mandatory = $false)]
  [string]$AdminPassword,

  [Parameter(Mandatory = $false)]
  [string]$TechnicianPassword
)

if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
  throw "Missing connection string. Pass -ConnectionString or set ConnectionStrings__AirSolutionsDb."
}

if ([string]::IsNullOrWhiteSpace($AdminPassword)) {
  $secureAdminPassword = Read-Host -AsSecureString "Admin password"
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureAdminPassword)
  try {
    $AdminPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  }
  finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

if ([string]::IsNullOrWhiteSpace($TechnicianPassword)) {
  $secureTechnicianPassword = Read-Host -AsSecureString "Technician password"
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureTechnicianPassword)
  try {
    $TechnicianPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  }
  finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

$env:ConnectionStrings__AirSolutionsDb = $ConnectionString
$env:AIRSOLUTIONS_ADMIN_PASSWORD = $AdminPassword
$env:AIRSOLUTIONS_TECHNICIAN_PASSWORD = $TechnicianPassword

try {
  dotnet run --project backend/src/AirSolutions.DbTools -- upsert-users --technician-name $TechnicianName
}
finally {
  Remove-Item Env:\AIRSOLUTIONS_ADMIN_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:\AIRSOLUTIONS_TECHNICIAN_PASSWORD -ErrorAction SilentlyContinue
}
