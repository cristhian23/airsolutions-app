import { formatAppointmentStatus } from "@/lib/appointment-utils";
import type { AppointmentStatus } from "@/lib/types";

const statusClasses: Record<AppointmentStatus, string> = {
  Pendiente: "badge badge-neutral badge-soft",
  Confirmado: "badge badge-info badge-soft",
  EnCamino: "badge badge-warning badge-soft",
  Trabajando: "badge badge-secondary badge-soft",
  Completado: "badge border-0 bg-[#5a9fd6] text-white",
  Cancelado: "badge badge-error badge-soft",
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return <span className={statusClasses[status]}>{formatAppointmentStatus(status)}</span>;
}
