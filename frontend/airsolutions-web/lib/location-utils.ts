export interface ParsedCoordinates {
  latitude: number;
  longitude: number;
}

export function parseCoordinatesInput(value: string): ParsedCoordinates | null {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return null;
  }

  const [latitudeText, longitudeText, ...rest] = trimmedValue.split(",").map((segment) => segment.trim());

  if (!latitudeText || !longitudeText || rest.length > 0) {
    return null;
  }

  const latitude = Number(latitudeText);
  const longitude = Number(longitudeText);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return null;
  }

  return { latitude, longitude };
}

export function toCoordinatesInput(latitude: number | null, longitude: number | null): string {
  if (latitude === null || longitude === null) {
    return "";
  }

  return `${latitude}, ${longitude}`;
}

export function buildGoogleMapsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}
