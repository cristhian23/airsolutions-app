dotnet test "backend/AirSolutions.slnx"
if ($?) {
  npm run lint --prefix "frontend/airsolutions-web"
}
if ($?) {
  $env:API_UPSTREAM_ORIGIN = "https://example.invalid"
  npm run build --prefix "frontend/airsolutions-web"
}
