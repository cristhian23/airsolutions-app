"use client";

import { useEffect, useId, useRef } from "react";
import type { AppointmentEvidenceGallery, AppointmentEvidenceItem } from "@/lib/types";
import { formatFileSize } from "@/lib/image-utils";

interface AppointmentEvidenceGallerySheetProps {
  open: boolean;
  loading: boolean;
  deletingEvidenceId: string | null;
  error: string | null;
  gallery: AppointmentEvidenceGallery | null;
  onClose: () => void;
  onDeleteEvidence: (evidence: AppointmentEvidenceItem) => Promise<void>;
}

function formatEvidenceTime(value: string) {
  return new Date(Number(value) || value).toLocaleString("es-DO", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function EvidenceGroup({
  title,
  items,
  deletingEvidenceId,
  onDeleteEvidence,
}: {
  title: string;
  items: AppointmentEvidenceItem[];
  deletingEvidenceId: string | null;
  onDeleteEvidence: (evidence: AppointmentEvidenceItem) => Promise<void>;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="as-eyebrow">{title}</p>
          <p className="mt-1 text-sm text-slate-600">{items.length} imagen{items.length === 1 ? "" : "es"} disponible{items.length === 1 ? "" : "s"}</p>
        </div>
      </div>

      {items.length === 0 ? <p className="as-panel px-4 py-3 text-sm text-slate-500">Todavía no hay imágenes en esta fase.</p> : null}

      <div className="grid gap-3">
        {items.map((item) => (
          <article key={item.id} className="as-panel overflow-hidden p-3">
            <a href={item.fileUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-[1rem] bg-slate-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.fileUrl} alt={`Evidencia ${title.toLowerCase()}`} className="h-52 w-full object-cover" loading="lazy" />
            </a>
            <div className="mt-3 flex flex-wrap items-start justify-between gap-2 text-sm">
              <div>
                <p className="font-semibold text-slate-900">{item.uploadedByName}</p>
                <p className="text-slate-600">{item.uploadedByRole} · {formatEvidenceTime(item.createdAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm">{formatFileSize(item.sizeBytes)}</span>
                <button
                  type="button"
                  className="btn btn-outline btn-error btn-xs min-h-10"
                  disabled={deletingEvidenceId === item.id}
                  onClick={() => void onDeleteEvidence(item)}
                >
                  {deletingEvidenceId === item.id ? "Borrando..." : "Borrar"}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function AppointmentEvidenceGallerySheet({
  open,
  loading,
  deletingEvidenceId,
  error,
  gallery,
  onClose,
  onDeleteEvidence,
}: AppointmentEvidenceGallerySheetProps) {
  const dialogTitleId = useId();
  const dialogDescriptionId = useId();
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
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogTitleId}
        aria-describedby={dialogDescriptionId}
        className="max-h-[calc(100vh-1rem)] w-full overflow-y-auto rounded-[2rem] bg-white px-4 pb-5 pt-4 shadow-2xl sm:max-h-[calc(100vh-3rem)] sm:max-w-3xl sm:px-5 sm:pt-5"
      >
        <div className="mx-auto max-w-md space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-3">
            <div className="min-w-0 space-y-1 pr-2">
              <h2 id={dialogTitleId} className="text-xl font-semibold text-slate-900">Imágenes del servicio</h2>
              <p id={dialogDescriptionId} className="text-sm text-slate-500">Se cargan al abrir esta vista para no gastar datos antes de tiempo.</p>
            </div>
            <button ref={closeButtonRef} type="button" aria-label="Cerrar" className="btn btn-circle btn-ghost min-h-11 min-w-11 shrink-0 self-start" onClick={onClose}>
              ✕
            </button>
          </div>

          {error ? <div role="alert" className="alert alert-error text-sm">{error}</div> : null}
          {loading ? <div className="skeleton h-56 w-full rounded-[1.75rem]" /> : null}

          {!loading && !error ? (
            <div className="space-y-5">
              <EvidenceGroup title="Inicio del trabajo" items={gallery?.start ?? []} deletingEvidenceId={deletingEvidenceId} onDeleteEvidence={onDeleteEvidence} />
              <EvidenceGroup title="Finalización" items={gallery?.completed ?? []} deletingEvidenceId={deletingEvidenceId} onDeleteEvidence={onDeleteEvidence} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
