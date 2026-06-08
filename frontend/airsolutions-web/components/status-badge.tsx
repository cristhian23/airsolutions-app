import { formatAppointmentStatus } from "@/lib/appointment-utils";
import type { AppointmentStatus } from "@/lib/types";

const statusClasses: Record<AppointmentStatus, string> = {
  Pendiente: "inline-flex min-h-8 items-center rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700",
  Confirmado: "inline-flex min-h-8 items-center rounded-full border border-sky-200 bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700",
  EnCamino: "inline-flex min-h-8 items-center rounded-full border border-amber-200 bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800",
  Trabajando: "inline-flex min-h-8 items-center rounded-full border border-violet-200 bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-700",
  Completado: "inline-flex min-h-8 items-center rounded-full border border-[#5a9fd6]/20 bg-[#5a9fd6] px-3 py-1 text-xs font-semibold text-white",
  Cancelado: "inline-flex min-h-8 items-center rounded-full border border-rose-200 bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700",
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return <span className={statusClasses[status]}>{formatAppointmentStatus(status)}</span>;
}
