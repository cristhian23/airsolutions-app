const developmentApiBaseUrl = "http://localhost:5098/api";

function getApiBaseUrl(): string {
  const configuredApiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (configuredApiBaseUrl) {
    return configuredApiBaseUrl;
  }

  if (process.env.NODE_ENV === "production") {
    return "/api";
  }

  return developmentApiBaseUrl;
}

export const apiBaseUrl = getApiBaseUrl();
