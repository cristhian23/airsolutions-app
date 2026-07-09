"use client";

import { useEffect, useRef } from "react";
import type { Technician } from "@/lib/types";

interface TechnicianLocationsSheetProps {
  open: boolean;
  technicians: Technician[];
  onClose: () => void;
}

function formatCapturedAt(value: string | null) {
  if (!value) {
    return null;
  }

  return new Date(Number(value) || value).toLocaleString("es-DO", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function buildMapsUrl(latitude: number, longitude: number) {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

export function TechnicianLocationsSheet({ open, technicians, onClose }: TechnicianLocationsSheetProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose, open]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/35 px-3 pb-4 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur-sm sm:px-4 sm:py-6">
      <div role="dialog" aria-modal="true" className="max-h-[calc(100vh-1rem)] w-full overflow-y-auto rounded-[2rem] bg-white p-5 shadow-2xl sm:max-h-[calc(100vh-3rem)] sm:max-w-xl">
        <div className="mx-auto max-w-md space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-3">
            <div className="min-w-0 space-y-1 pr-2">
              <h2 className="text-xl font-semibold text-slate-900">Ubicaciones de técnicos</h2>
              <p className="text-sm text-slate-500">Consulta la última ubicación registrada de cada técnico.</p>
            </div>
            <button ref={closeButtonRef} type="button" className="btn btn-circle btn-ghost btn-sm shrink-0 self-start" onClick={onClose}>
              ✕
            </button>
          </div>

          <div className="space-y-3">
            {technicians.map((technician) => {
              const hasLocation = technician.lastKnownLatitude !== null && technician.lastKnownLongitude !== null;
              const capturedAt = formatCapturedAt(technician.lastKnownLocationCapturedAt);

              return (
                <article key={technician.id} className="rounded-[1.5rem] border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{technician.name}</p>
                      <p className="mt-1 text-xs text-slate-500">{technician.phone}</p>
                    </div>
                    {hasLocation ? <span className="badge badge-outline badge-sm border-emerald-200 text-emerald-700">Con ubicación</span> : <span className="badge badge-outline badge-sm">Sin ubicación</span>}
                  </div>

                  {hasLocation ? (
                    <div className="mt-3 space-y-3">
                      <div className="rounded-[1rem] bg-slate-50 px-3 py-3 text-sm text-slate-700">
                        <p className="font-medium text-slate-900">Última actualización</p>
                        <p className="mt-1">{capturedAt ?? "Sin fecha registrada"}</p>
                        <p className="mt-2 text-xs text-slate-500">{technician.lastKnownLatitude}, {technician.lastKnownLongitude}</p>
                      </div>
                      <a
                        href={buildMapsUrl(technician.lastKnownLatitude!, technician.lastKnownLongitude!)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline btn-sm min-h-11 w-full"
                      >
                        Ver en mapa
                      </a>
                    </div>
                  ) : (
                    <div className="mt-3 rounded-[1rem] border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-500">
                      Todavía no hay una ubicación reciente registrada para este técnico.
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
