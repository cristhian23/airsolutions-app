import Link from "next/link";
import { formatServiceTypes } from "@/lib/appointment-utils";
import { PriorityBadge } from "@/components/priority-badge";
import { StatusBadge } from "@/components/status-badge";
import type { Appointment } from "@/lib/types";

interface ServiceCardProps {
  appointment: Appointment;
  compact?: boolean;
  href?: string;
  onEdit?: () => void;
}

export function ServiceCard({ appointment, compact = false, href, onEdit }: ServiceCardProps) {
  const start = new Date(Number(appointment.scheduledStart) || appointment.scheduledStart);

  return (
    <article className="relative overflow-hidden rounded-[1.75rem] border border-white/70 bg-white p-4 shadow-sm transition hover:shadow-md">
      {href ? <Link href={href} className="absolute inset-0 z-10" aria-label={`Abrir detalle de ${appointment.customerName}`} /> : null}
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">{appointment.customerName}</p>
          <p className="mt-1 text-xs text-slate-500">{appointment.address}</p>
        </div>
        <div className="relative z-20 flex items-center gap-2">
          <StatusBadge status={appointment.status} />
          {onEdit ? (
            <button
              type="button"
              className="btn btn-circle btn-ghost btn-sm border border-slate-200/80 bg-white/90 shadow-sm"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onEdit();
              }}
              aria-label={`Editar servicio de ${appointment.customerName}`}
            >
              ✎
            </button>
          ) : null}
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2 text-sm text-slate-600">
        <span className="rounded-full bg-slate-100 px-3 py-1 font-medium">
          {start.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
        </span>
        <span>{formatServiceTypes(appointment.serviceTypes)}</span>
      </div>
      {!compact ? (
        <div className="mt-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">Técnico</p>
            <p className="text-sm font-medium text-slate-700">{appointment.technicianName}</p>
          </div>
          <PriorityBadge priority={appointment.priority} />
        </div>
      ) : null}
    </article>
  );
}
