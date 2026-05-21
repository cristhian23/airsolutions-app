if (-not (Test-Path -LiteralPath "infra/.env")) {
  throw "Missing infra/.env. Copy infra/.env.example to infra/.env before resetting the database."
}

docker compose --env-file "infra/.env" -f "infra/docker-compose.yml" down -v --remove-orphans
docker compose --env-file "infra/.env" -f "infra/docker-compose.yml" up -d
