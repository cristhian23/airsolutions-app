"use client";

import { useState } from "react";

interface DateRangePickerProps {
  from: string;
  to: string;
  submitting?: boolean;
  onChange: (from: string, to: string) => void;
}

type PresetKey = "thisMonth" | "lastMonth" | "last3Months" | "thisYear" | "custom";

const presets: { key: PresetKey; label: string }[] = [
  { key: "thisMonth", label: "Este mes" },
  { key: "lastMonth", label: "Mes pasado" },
  { key: "last3Months", label: "Últimos 3 meses" },
  { key: "thisYear", label: "Este año" },
];

function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function rangeForPreset(key: PresetKey): { from: string; to: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();

  switch (key) {
    case "thisMonth": {
      const from = new Date(y, m, 1);
      return { from: toLocalDateString(from), to: toLocalDateString(now) };
    }
    case "lastMonth": {
      const from = new Date(y, m - 1, 1);
      const to = new Date(y, m, 0);
      return { from: toLocalDateString(from), to: toLocalDateString(to) };
    }
    case "last3Months": {
      const from = new Date(y, m - 3, 1);
      return { from: toLocalDateString(from), to: toLocalDateString(now) };
    }
    case "thisYear": {
      const from = new Date(y, 0, 1);
      return { from: toLocalDateString(from), to: toLocalDateString(now) };
    }
    default:
      return { from: toLocalDateString(now), to: toLocalDateString(now) };
  }
}

function closestPreset(from: string, to: string): PresetKey | null {
  const entries = presets.filter((p) => p.key !== "custom");
  for (const entry of entries) {
    const r = rangeForPreset(entry.key);
    if (r.from === from && r.to === to) return entry.key;
  }
  return "custom";
}

export function DateRangePicker({ from, to, submitting = false, onChange }: DateRangePickerProps) {
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);

  const activePreset = closestPreset(draftFrom, draftTo);
  const isInvalidRange = draftFrom > draftTo;
  const hasPendingChanges = draftFrom !== from || draftTo !== to;

  function handlePreset(key: PresetKey) {
    const r = rangeForPreset(key);
    setDraftFrom(r.from);
    setDraftTo(r.to);
    onChange(r.from, r.to);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        {presets.map((preset) => (
          <button
            key={preset.key}
            type="button"
            className={`btn btn-sm flex-1 min-w-16 ${activePreset === preset.key ? "btn-primary" : "btn-ghost"}`}
            onClick={() => handlePreset(preset.key)}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div className="flex items-end gap-2">
        <label className="form-control flex-1">
          <span className="label-text mb-1 text-xs font-medium text-slate-500">Desde</span>
          <input
            type="date"
            className="input input-bordered input-sm w-full"
            value={draftFrom}
            onChange={(e) => setDraftFrom(e.target.value)}
          />
        </label>
        <span className="pb-1 text-sm text-slate-400">—</span>
        <label className="form-control flex-1">
          <span className="label-text mb-1 text-xs font-medium text-slate-500">Hasta</span>
          <input
            type="date"
            className="input input-bordered input-sm w-full"
            value={draftTo}
            onChange={(e) => setDraftTo(e.target.value)}
          />
        </label>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          {isInvalidRange ? "La fecha final debe ser igual o posterior a la inicial." : "El resumen y la exportación usan exactamente este rango."}
        </p>
        <button
          type="button"
          className="btn btn-primary btn-sm w-full sm:w-fit"
          disabled={submitting || isInvalidRange || !hasPendingChanges}
          onClick={() => onChange(draftFrom, draftTo)}
        >
          Aplicar
        </button>
      </div>
    </div>
  );
}
