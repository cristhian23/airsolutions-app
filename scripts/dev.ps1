docker compose -f "infra/docker-compose.yml" up -d
Start-Process powershell -ArgumentList '-NoExit', '-Command', '$env:SeedData__Enabled="true"; dotnet run --project "backend/src/AirSolutions.Api"'
Start-Process powershell -ArgumentList '-NoExit', '-Command', 'npm run dev --prefix "frontend/airsolutions-web"'
