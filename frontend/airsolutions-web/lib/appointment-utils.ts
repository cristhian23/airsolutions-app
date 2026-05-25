import type { AppointmentFormInput, AppointmentStatus, ServiceType, UserRole } from "@/lib/types";

export const serviceTypes = [
  "Instalacion",
  "Mantenimiento",
  "Reparacion",
  "Diagnostico",
  "RecargaDeGas",
  "Lavado",
  "Desinstalacion",
] as const;

export const priorities = ["Baja", "Normal", "Alta", "Emergencia"] as const;

export const statuses = [
  "Pendiente",
  "Confirmado",
  "EnCamino",
  "Trabajando",
  "Completado",
  "Cancelado",
] as const;

export function formatAppointmentStatus(status: AppointmentStatus): string {
  if (status === "EnCamino") {
    return "En Camino";
  }

  return status;
}

export function getAllowedNextStatuses(role: UserRole, status: AppointmentStatus): AppointmentStatus[] {
  if (role === "Admin") {
    return statuses.filter((candidate) => candidate !== status && candidate !== "Cancelado");
  }

  switch (status) {
    case "Pendiente":
      return ["Confirmado"];
    case "Confirmado":
      return ["EnCamino"];
    case "EnCamino":
      return ["Trabajando"];
    case "Trabajando":
      return ["Completado"];
    default:
      return [];
  }
}

export function getInitialFormInput(): AppointmentFormInput {
  const now = new Date();
  const roundedHour = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1, 0, 0, 0);
  const pad = (value: number) => value.toString().padStart(2, "0");

  return {
    customerId: "",
    technicianId: "",
    scheduledDate: `${roundedHour.getFullYear()}-${pad(roundedHour.getMonth() + 1)}-${pad(roundedHour.getDate())}`,
    scheduledTime: roundedHour.toTimeString().slice(0, 5),
    serviceTypes: ["Mantenimiento"],
    priority: "Normal",
    address: "",
    coordinates: "",
    notes: "",
    status: "Pendiente",
  };
}

export function formatServiceTypes(selectedServiceTypes: readonly ServiceType[]): string {
  return selectedServiceTypes.join(", ");
}
