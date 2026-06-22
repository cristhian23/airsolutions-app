import { apiBaseUrl } from "@/lib/config";
import { parseMapLink } from "@/lib/location-utils";
import type {
  Appointment,
  AppointmentCompletionDraft,
  AppointmentDetail,
  AppointmentEvidenceGallery,
  AppointmentEvidenceSummary,
  AppointmentFormInput,
  AppointmentStatus,
  AuthMe,
  Customer,
  CustomerFormInput,
  EvidencePhase,
  NotificationItem,
  TechnicianLocation,
  Technician,
} from "@/lib/types";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

function defaultHeaders(body?: BodyInit | null): HeadersInit {
  if (body instanceof FormData) {
    return {};
  }

  return {
    "Content-Type": "application/json",
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const body = init?.body;

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers: {
      ...defaultHeaders(body),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
    credentials: "include",
  });

  if (!response.ok) {
    let message = "No se pudo completar la solicitud.";

    try {
      const payload = (await response.json()) as { message?: string };
      if (payload.message) {
        message = payload.message;
      }
    } catch {
      // keep default message
    }

    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

function toScheduledStart(input: AppointmentFormInput): string {
  return new Date(`${input.scheduledDate}T${input.scheduledTime}:00`).toISOString();
}

function toAppointmentPayload(input: AppointmentFormInput) {
  const parsedMapLink = parseMapLink(input.mapLink);

  return {
    customerId: input.customerId,
    technicianId: input.technicianId,
    scheduledStart: toScheduledStart(input),
    serviceTypes: input.serviceTypes,
    priority: input.priority,
    address: input.address,
    notes: input.notes,
    mapLink: parsedMapLink,
    status: input.status,
  };
}

export async function login(username: string, password: string): Promise<AuthMe> {
  return request<AuthMe>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function logout(): Promise<void> {
  await request<void>("/auth/logout", { method: "POST" });
}

export async function getMe(): Promise<AuthMe> {
  return request<AuthMe>("/auth/me");
}

export async function startViewAsTechnician(technicianId: string): Promise<AuthMe> {
  return request<AuthMe>("/auth/view-as-technician", {
    method: "POST",
    body: JSON.stringify({ technicianId }),
  });
}

export async function stopViewAsTechnician(): Promise<AuthMe> {
  return request<AuthMe>("/auth/view-as-technician", { method: "DELETE" });
}

export async function getAppointments(from?: string, to?: string): Promise<Appointment[]> {
  const endpoint = "/appointments";
  const params = new URLSearchParams();

  if (from) params.set("from", from);
  if (to) params.set("to", to);

  return request<Appointment[]>(`${endpoint}?${params.toString()}`);
}

export async function getAppointmentDetail(id: string): Promise<AppointmentDetail> {
  return request<AppointmentDetail>(`/appointments/${id}`);
}

export async function getTechnicians(): Promise<Technician[]> {
  return request<Technician[]>("/technicians");
}

export async function getCustomers(): Promise<Customer[]> {
  return request<Customer[]>("/customers");
}

export async function createCustomer(input: CustomerFormInput): Promise<Customer> {
  return request<Customer>("/customers", {
    method: "POST",
    body: JSON.stringify({
      name: input.name.trim(),
      phone: input.phone.trim(),
      mapLink: parseMapLink(input.mapLink),
    }),
  });
}

export async function updateCustomer(id: string, input: CustomerFormInput): Promise<Customer> {
  return request<Customer>(`/customers/${id}`, {
    method: "PUT",
    body: JSON.stringify({
      name: input.name.trim(),
      phone: input.phone.trim(),
      mapLink: parseMapLink(input.mapLink),
    }),
  });
}

export async function createAppointment(input: AppointmentFormInput): Promise<AppointmentDetail> {
  return request<AppointmentDetail>("/appointments", {
    method: "POST",
    body: JSON.stringify(toAppointmentPayload(input)),
  });
}

export async function updateAppointment(id: string, input: AppointmentFormInput): Promise<Appointment> {
  return request<Appointment>(`/appointments/${id}`, {
    method: "PUT",
    body: JSON.stringify(toAppointmentPayload(input)),
  });
}

export async function deleteAppointment(id: string): Promise<void> {
  await request<void>(`/appointments/${id}`, {
    method: "DELETE",
  });
}

export async function updateMyTechnicianLocation(location: TechnicianLocation): Promise<void> {
  await request<void>("/technicians/me/location", {
    method: "POST",
    body: JSON.stringify(location),
  });
}

export async function changeAppointmentStatus(
  id: string,
  status: AppointmentStatus,
  options?: {
    technicianLocation?: TechnicianLocation | null;
    completion?: AppointmentCompletionDraft | null;
  },
): Promise<void> {
  await request<void>(`/appointments/${id}/status`, {
    method: "POST",
    body: JSON.stringify({
      status,
      technicianLocation: options?.technicianLocation ?? null,
      completion: options?.completion ?? null,
    }),
  });
}

export async function addAppointmentNote(id: string, content: string): Promise<void> {
  await request<void>(`/appointments/${id}/notes`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

export async function uploadAppointmentEvidence(id: string, phase: EvidencePhase, files: File[]): Promise<AppointmentEvidenceSummary> {
  const form = new FormData();
  form.append("phase", phase);

  files.forEach((file) => {
    form.append("files", file, file.name);
  });

  return request<AppointmentEvidenceSummary>(`/appointments/${id}/evidences`, {
    method: "POST",
    body: form,
  });
}

export async function getAppointmentEvidences(id: string): Promise<AppointmentEvidenceGallery> {
  return request<AppointmentEvidenceGallery>(`/appointments/${id}/evidences`);
}

export async function deleteAppointmentEvidence(id: string, evidenceId: string): Promise<AppointmentEvidenceSummary> {
  return request<AppointmentEvidenceSummary>(`/appointments/${id}/evidences/${evidenceId}`, {
    method: "DELETE",
  });
}

export async function getNotifications(): Promise<NotificationItem[]> {
  return request<NotificationItem[]>("/notifications");
}

export async function markNotificationRead(id: string): Promise<void> {
  await request<void>(`/notifications/${id}/read`, { method: "PATCH" });
}
