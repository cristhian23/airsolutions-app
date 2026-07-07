export type UserRole = "Admin" | "Technician";

export interface AuthMe {
  userId: string;
  companyId: string;
  companyName: string;
  companySlug: string;
  companyLogoUrl: string | null;
  companyPrimaryColor: string | null;
  companySecondaryColor: string | null;
  username: string;
  isCompanyPrimaryAdmin: boolean;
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

export type EvidencePhase = "start" | "completed";

export type CompletionReceiverRelationship = "Cliente" | "Familiar" | "Recepcion" | "Seguridad" | "Otro";

export type CompletionWithoutSignatureReason = "ClienteNoPresente" | "RecibioOtraPersona" | "ClienteNoQuisoFirmar" | "CierreCoordinadoPorTelefono" | "Otro";

export interface TechnicianLocation {
  latitude: number;
  longitude: number;
}

export interface AppointmentCompletionDraft {
  receiverRelationship: CompletionReceiverRelationship;
  receiverName: string;
  signatureDataUrl: string | null;
  withoutSignatureReason: CompletionWithoutSignatureReason | null;
  withoutSignatureDetail: string;
}

export interface AppointmentCompletion extends AppointmentCompletionDraft {
  capturedAt: string;
}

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

export interface AppointmentEvidenceSummary {
  startCount: number;
  completedCount: number;
  maxFilesPerPhase: number;
  minimumRequiredFilesPerPhase: number;
  canUploadStart: boolean;
  canUploadCompleted: boolean;
}

export interface AppointmentEvidenceItem {
  id: string;
  phase: EvidencePhase;
  fileUrl: string;
  contentType: string;
  sizeBytes: number;
  uploadedByName: string;
  uploadedByRole: string;
  createdAt: string;
}

export interface AppointmentEvidenceGallery {
  start: AppointmentEvidenceItem[];
  completed: AppointmentEvidenceItem[];
}

export interface AppointmentDetail {
  appointment: Appointment;
  events: AppointmentStatusEvent[];
  notes: AppointmentNote[];
  evidenceSummary: AppointmentEvidenceSummary;
  completion: AppointmentCompletion | null;
}

export interface Technician {
  id: string;
  name: string;
  phone: string;
  lastKnownLatitude: number | null;
  lastKnownLongitude: number | null;
  lastKnownLocationCapturedAt: string | null;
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

export interface CompanyUser {
  userId: string;
  username: string;
  isActive: boolean;
  isCompanyPrimaryAdmin: boolean;
  role: UserRole;
  technicianId: string | null;
  technicianName: string | null;
  technicianPhone: string | null;
}

export interface CompanyUserFormInput {
  role: UserRole;
  username: string;
  password: string;
  technicianName: string;
  technicianPhone: string;
}

export interface CompanyUserUpdateInput {
  username: string;
  technicianName: string;
  technicianPhone: string;
}

export interface PlatformAdminMe {
  username: string;
}

export interface PlatformCompany {
  companyId: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  isActive: boolean;
  createdAt: string;
  firstAdminUsername: string | null;
}

export interface PlatformCompanyAdmin {
  userId: string;
  username: string;
  isActive: boolean;
  isCompanyPrimaryAdmin: boolean;
}

export interface PlatformCompanyFormInput {
  companyName: string;
  companySlug: string;
  isActive: boolean;
  adminUsername: string;
  adminPassword: string;
}

export interface PlatformCompanyUpdateInput {
  companyName: string;
  companySlug: string;
  primaryColor: string;
  secondaryColor: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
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
