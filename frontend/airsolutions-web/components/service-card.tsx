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
  grouped?: boolean;
  isLast?: boolean;
}

export function ServiceCard({ appointment, compact = false, href, onEdit, grouped = false, isLast = false }: ServiceCardProps) {
  const start = new Date(Number(appointment.scheduledStart) || appointment.scheduledStart);
  const scheduleDate = start.toLocaleDateString("es-DO", { weekday: "short", day: "numeric", month: "short" });
  const scheduleTime = start.toLocaleTimeString("es-DO", { hour: "numeric", minute: "2-digit" });
  const rootClassName = grouped
    ? `relative overflow-hidden px-1 py-4 transition first:pt-0 last:pb-0 ${isLast ? "" : "border-b border-slate-200/80"}`
    : "as-card relative overflow-hidden p-4 transition hover:-translate-y-0.5 hover:shadow-md";

  return (
    <article className={rootClassName}>
      {href ? <Link href={href} className="absolute inset-0 z-10" aria-label={`Abrir detalle de ${appointment.customerName}`} /> : null}
      <div className={`relative ${grouped ? "rounded-[1.25rem] px-3 py-3 transition hover:bg-slate-50/90" : ""}`}>
        <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="as-eyebrow">Servicio</span>
          </div>
          <p className="mt-2 text-base font-semibold text-slate-900">{appointment.customerName}</p>
          <p className="mt-1 line-clamp-2 text-sm text-slate-500">{appointment.address}</p>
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
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
            {scheduleDate} · {scheduleTime}
          </span>
          <span className="min-w-0 flex-1 text-sm text-slate-600">{formatServiceTypes(appointment.serviceTypes)}</span>
        </div>
        {!compact ? (
          grouped ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[1rem] bg-slate-50/80 px-3 py-3">
              <div className="min-w-0">
                <p className="as-eyebrow">Técnico</p>
                <p className="mt-1 truncate text-sm font-semibold text-slate-700">{appointment.technicianName}</p>
              </div>
              <PriorityBadge priority={appointment.priority} />
            </div>
          ) : (
            <div className="as-panel mt-4 flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="as-eyebrow">Técnico</p>
                <p className="mt-1 truncate text-sm font-semibold text-slate-700">{appointment.technicianName}</p>
              </div>
              <PriorityBadge priority={appointment.priority} />
            </div>
          )
        ) : null}
      </div>
    </article>
  );
}
