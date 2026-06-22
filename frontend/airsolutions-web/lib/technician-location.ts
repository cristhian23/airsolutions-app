import type { TechnicianLocation } from "@/lib/types";

function hasGeolocationSupport() {
  return typeof navigator !== "undefined" && "geolocation" in navigator;
}

export function getCurrentTechnicianLocation(): Promise<TechnicianLocation> {
  if (!hasGeolocationSupport()) {
    return Promise.reject(new Error("Este dispositivo no permite compartir ubicación desde el navegador."));
  }

  return new Promise<TechnicianLocation>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        switch (error.code) {
          case error.PERMISSION_DENIED:
            reject(new Error("Necesitas permitir la ubicación para marcar el servicio En Camino."));
            return;
          case error.POSITION_UNAVAILABLE:
            reject(new Error("No pudimos obtener tu ubicación actual. Verifica tu GPS e inténtalo de nuevo."));
            return;
          case error.TIMEOUT:
            reject(new Error("La ubicación tardó demasiado en responder. Inténtalo otra vez con mejor señal."));
            return;
          default:
            reject(new Error("No pudimos obtener tu ubicación actual."));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
    );
  });
}

export async function getTechnicianLocationIfAlreadyGranted(): Promise<TechnicianLocation | null> {
  if (!hasGeolocationSupport() || typeof navigator.permissions?.query !== "function") {
    return null;
  }

  try {
    const permission = await navigator.permissions.query({ name: "geolocation" as PermissionName });
    if (permission.state !== "granted") {
      return null;
    }

    return await getCurrentTechnicianLocation();
  } catch {
    return null;
  }
}
