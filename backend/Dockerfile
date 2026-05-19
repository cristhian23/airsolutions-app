FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY backend/src/AirSolutions.Api/AirSolutions.Api.csproj backend/src/AirSolutions.Api/
COPY backend/src/AirSolutions.Application/AirSolutions.Application.csproj backend/src/AirSolutions.Application/
COPY backend/src/AirSolutions.Domain/AirSolutions.Domain.csproj backend/src/AirSolutions.Domain/
COPY backend/src/AirSolutions.Infrastructure/AirSolutions.Infrastructure.csproj backend/src/AirSolutions.Infrastructure/
RUN dotnet restore backend/src/AirSolutions.Api/AirSolutions.Api.csproj

COPY backend/src/ backend/src/
RUN dotnet publish backend/src/AirSolutions.Api/AirSolutions.Api.csproj -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

ENV ASPNETCORE_FORWARDEDHEADERS_ENABLED=true

COPY --from=build /app/publish .

ENTRYPOINT ["sh", "-c", "ASPNETCORE_URLS=${ASPNETCORE_URLS:-http://0.0.0.0:${PORT:-8080}} dotnet AirSolutions.Api.dll"]
