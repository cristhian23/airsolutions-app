"use client";

import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import type { Appointment } from "@/lib/types";

interface TechnicianChartProps {
  appointments: Appointment[];
}

const CHART_COLORS = ["#08213D", "#12B8B2", "#087F92", "#50E0D5", "#0F766E", "#334155", "#64748B"];

export function TechnicianChart({ appointments }: TechnicianChartProps) {
  const data = useMemo(() => {
    const counts: Record<string, { completed: number; total: number }> = {};

    for (const a of appointments) {
      const name = a.technicianName || "Sin asignar";
      if (!counts[name]) counts[name] = { completed: 0, total: 0 };
      counts[name].total++;
      if (a.status === "Completado") counts[name].completed++;
    }

    return Object.entries(counts)
      .map(([name, stats], idx) => ({
        name,
        total: stats.total,
        completados: stats.completed,
        color: CHART_COLORS[idx % CHART_COLORS.length],
      }))
      .sort((a, b) => b.total - a.total);
  }, [appointments]);

  if (data.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-400">Sin datos para este rango.</p>;
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="name"
            tick={{ fontSize: 11, fill: "#334155" }}
            tickLine={false}
            axisLine={false}
            width={90}
          />
          <Tooltip
            contentStyle={{
              borderRadius: "1rem",
              border: "1px solid rgba(203,213,225,0.6)",
              fontSize: "0.8125rem",
              boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
            }}
          />
          <Bar dataKey="total" name="Servicios" fill="#08213D" radius={[0, 6, 6, 0]} maxBarSize={20} />
          <Bar dataKey="completados" name="Completados" fill="#12B8B2" radius={[0, 6, 6, 0]} maxBarSize={20} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
