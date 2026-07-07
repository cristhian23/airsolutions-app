"use client";

import { useMemo } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import type { Appointment, AppointmentStatus } from "@/lib/types";
import { formatAppointmentStatus } from "@/lib/appointment-utils";

interface StatusDistributionChartProps {
  appointments: Appointment[];
}

const STATUS_COLORS: Record<string, string> = {
  Pendiente: "#94a3b8",
  Confirmado: "#3b82f6",
  EnCamino: "#f59e0b",
  Trabajando: "#8b5cf6",
  Completado: "#22c55e",
  Cancelado: "#ef4444",
};

export function StatusDistributionChart({ appointments }: StatusDistributionChartProps) {
  const data = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of appointments) {
      counts[a.status] = (counts[a.status] ?? 0) + 1;
    }
    return Object.entries(counts)
      .map(([status, count]) => ({
        name: formatAppointmentStatus(status as AppointmentStatus),
        status,
        count,
        color: STATUS_COLORS[status] ?? "#94a3b8",
      }))
      .sort((a, b) => b.count - a.count);
  }, [appointments]);

  if (data.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-400">Sin datos para este rango.</p>;
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={80}
              paddingAngle={2}
              dataKey="count"
              strokeWidth={0}
            >
              {data.map((entry) => (
                <Cell key={entry.status} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                borderRadius: "1rem",
                border: "1px solid rgba(203,213,225,0.6)",
                fontSize: "0.8125rem",
                boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
              }}
              formatter={(value, name) => [`${value ?? 0} servicios`, name]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5">
        {data.map((entry) => (
          <span key={entry.status} className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            {entry.name} ({entry.count})
          </span>
        ))}
      </div>
    </div>
  );
}
