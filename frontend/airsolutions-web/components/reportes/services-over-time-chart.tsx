"use client";

import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import type { Appointment } from "@/lib/types";

interface ServicesOverTimeChartProps {
  appointments: Appointment[];
}

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatWeekLabel(date: Date): string {
  const day = date.getDate();
  const month = date.toLocaleDateString("es-DO", { month: "short" });
  return `${day} ${month}`;
}

export function ServicesOverTimeChart({ appointments }: ServicesOverTimeChartProps) {
  const data = useMemo(() => {
    if (appointments.length === 0) return [];

    // Sort by scheduled start
    const sorted = [...appointments].sort(
      (a, b) => new Date(Number(a.scheduledStart) || a.scheduledStart).getTime() - new Date(Number(b.scheduledStart) || b.scheduledStart).getTime(),
    );

    const first = new Date(Number(sorted[0].scheduledStart) || sorted[0].scheduledStart);
    const last = new Date(Number(sorted[sorted.length - 1].scheduledStart) || sorted[sorted.length - 1].scheduledStart);
    const diffDays = Math.round((last.getTime() - first.getTime()) / (1000 * 60 * 60 * 24));

    // Choose grouping: daily if <= 31 days, weekly if <= 90, monthly otherwise
    interface Bucket {
      label: string;
      count: number;
      completed: number;
    }

    if (diffDays <= 31) {
      // Group by day
      const buckets: Record<string, Bucket> = {};
      for (const a of sorted) {
        const d = new Date(Number(a.scheduledStart) || a.scheduledStart);
        const key = toLocalDateKey(d);
        if (!buckets[key]) {
          buckets[key] = { label: formatWeekLabel(d), count: 0, completed: 0 };
        }
        buckets[key].count++;
        if (a.status === "Completado") buckets[key].completed++;
      }
      return Object.values(buckets);
    }

    if (diffDays <= 90) {
      // Group by ISO week
      const buckets: Record<string, Bucket> = {};
      for (const a of sorted) {
        const d = new Date(Number(a.scheduledStart) || a.scheduledStart);
        const dayOfWeek = d.getDay();
        const monday = new Date(d);
        monday.setDate(d.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
        const key = toLocalDateKey(monday);
        if (!buckets[key]) {
          buckets[key] = { label: formatWeekLabel(monday), count: 0, completed: 0 };
        }
        buckets[key].count++;
        if (a.status === "Completado") buckets[key].completed++;
      }
      return Object.values(buckets);
    }

    // Group by month
    const months = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
    const buckets: Record<string, Bucket> = {};
    for (const a of sorted) {
      const d = new Date(Number(a.scheduledStart) || a.scheduledStart);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (!buckets[key]) {
        buckets[key] = { label: `${months[d.getMonth()]} ${d.getFullYear()}`, count: 0, completed: 0 };
      }
      buckets[key].count++;
      if (a.status === "Completado") buckets[key].completed++;
    }
    return Object.values(buckets);
  }, [appointments]);

  if (data.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-400">Sin datos para este rango.</p>;
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickLine={false}
            axisLine={{ stroke: "#e2e8f0" }}
            interval="preserveStartEnd"
          />
          <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              borderRadius: "1rem",
              border: "1px solid rgba(203,213,225,0.6)",
              fontSize: "0.8125rem",
              boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
            }}
          />
          <Bar dataKey="count" name="Servicios" fill="#08213D" radius={[6, 6, 0, 0]} maxBarSize={32} />
          <Bar dataKey="completed" name="Completados" fill="#12B8B2" radius={[6, 6, 0, 0]} maxBarSize={32} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
