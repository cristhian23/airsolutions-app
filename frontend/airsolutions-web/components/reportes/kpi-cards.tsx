"use client";

import type { Appointment } from "@/lib/types";

interface KpiCardsProps {
  appointments: Appointment[];
}

interface Kpi {
  label: string;
  value: string;
  sub: string;
  accent: boolean;
}

export function KpiCards({ appointments }: KpiCardsProps) {
  const total = appointments.length;
  const completed = appointments.filter((a) => a.status === "Completado").length;
  const cancelled = appointments.filter((a) => a.status === "Cancelado").length;
  const active = appointments.filter((a) => a.status === "EnCamino" || a.status === "Trabajando").length;
  const pending = appointments.filter((a) => a.status === "Pendiente" || a.status === "Confirmado").length;

  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
  const activeLabel = active === 1 ? "en curso" : "en curso";

  const cards: Kpi[] = [
    {
      label: "Total servicios",
      value: String(total),
      sub: "en el rango seleccionado",
      accent: false,
    },
    {
      label: "Completados",
      value: String(completed),
      sub: `${completionRate}% de finalización`,
      accent: true,
    },
    {
      label: "Activos",
      value: String(active),
      sub: activeLabel,
      accent: false,
    },
    {
      label: "Pendientes",
      value: String(pending),
      sub: `${cancelled} cancelados`,
      accent: false,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3">
      {cards.map((card) => (
        <article
          key={card.label}
          className={`rounded-[1.5rem] border p-4 ${
            card.accent
              ? "border-primary/18 bg-gradient-to-br from-primary/6 to-primary/3"
              : "border-slate-200/80 bg-white/90"
          }`}
        >
          <p className="as-eyebrow">{card.label}</p>
          <p className={`mt-1.5 text-2xl font-bold tracking-tight ${card.accent ? "text-primary" : "text-slate-900"}`}>
            {card.value}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">{card.sub}</p>
        </article>
      ))}
    </div>
  );
}
