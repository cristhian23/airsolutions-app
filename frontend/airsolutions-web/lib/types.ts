export type UserRole = "Admin" | "Technician";

export interface AuthMe {
  userId: string;
  username: string;
  actualRole: UserRole;
  effectiveRole: UserRole;
  technicianId: string | null;
  technicianName: string | null;
  isViewingAsTechnician: boolean;
}

export type AppointmentStatus =
  | "Pendiente"
  | "Confirmado"
  | "EnCamino"
  | "Trabajando"
  | "Completado"
  | "Cancelado";

export type AppointmentPriority = "Baja" | "Normal" | "Alta" | "Emergencia";

export type ServiceType =
  | "Instalacion"
  | "Mantenimiento"
  | "Reparacion"
  | "Diagnostico"
  | "RecargaDeGas"
  | "Lavado"
  | "Desinstalacion";

export interface Appointment {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  technicianId: string;
  technicianName: string;
  scheduledStart: string;
  estimatedDurationMinutes: number;
  serviceTypes: ServiceType[];
  priority: AppointmentPriority;
  status: AppointmentStatus;
  address: string;
  mapLink: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string;
}

export interface AppointmentStatusEvent {
  id: string;
  fromStatus: AppointmentStatus;
  toStatus: AppointmentStatus;
  actorName: string;
  actorRole: string;
  changedAt: string;
}

export interface AppointmentNote {
  id: string;
  authorName: string;
  authorRole: string;
  content: string;
  createdAt: string;
}

export interface AppointmentDetail {
  appointment: Appointment;
  events: AppointmentStatusEvent[];
  notes: AppointmentNote[];
}

export interface Technician {
  id: string;
  name: string;
  phone: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  mapLink: string | null;
}

export interface CustomerFormInput {
  name: string;
  phone: string;
  mapLink: string;
}

export interface AppointmentFormInput {
  customerId: string;
  technicianId: string;
  scheduledDate: string;
  scheduledTime: string;
  serviceTypes: ServiceType[];
  priority: AppointmentPriority;
  address: string;
  mapLink: string;
  notes: string;
  status: AppointmentStatus;
}

export interface NotificationItem {
  id: string;
  appointmentId?: string | null;
  recipientRole: string;
  recipientName: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}
