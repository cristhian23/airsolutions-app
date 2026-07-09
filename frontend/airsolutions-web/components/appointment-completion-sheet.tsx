"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { AppointmentCompletion, AppointmentCompletionDraft, CompletionReceiverRelationship, CompletionWithoutSignatureReason } from "@/lib/types";

interface AppointmentCompletionSheetProps {
  open: boolean;
  customerName: string;
  submitting: boolean;
  error: string | null;
  initialValue: AppointmentCompletion | null;
  onClose: () => void;
  onSubmit: (value: AppointmentCompletionDraft) => Promise<void>;
}

const receiverRelationshipOptions: { value: CompletionReceiverRelationship; label: string }[] = [
  { value: "Cliente", label: "Cliente" },
  { value: "Familiar", label: "Familiar" },
  { value: "Recepcion", label: "Recepción" },
  { value: "Seguridad", label: "Seguridad" },
  { value: "Otro", label: "Otro" },
];

const noSignatureReasonOptions: { value: CompletionWithoutSignatureReason; label: string }[] = [
  { value: "ClienteNoPresente", label: "Cliente no estaba presente" },
  { value: "RecibioOtraPersona", label: "Recibió otra persona" },
  { value: "ClienteNoQuisoFirmar", label: "Cliente no quiso firmar" },
  { value: "CierreCoordinadoPorTelefono", label: "Cierre coordinado por teléfono" },
  { value: "Otro", label: "Otro" },
];

const emptyDraft: AppointmentCompletionDraft = {
  receiverRelationship: "Cliente",
  receiverName: "",
  signatureDataUrl: null,
  withoutSignatureReason: null,
  withoutSignatureDetail: "",
};

function toDraft(value: AppointmentCompletion | null): AppointmentCompletionDraft {
  if (!value) {
    return emptyDraft;
  }

  return {
    receiverRelationship: value.receiverRelationship,
    receiverName: value.receiverName,
    signatureDataUrl: value.signatureDataUrl,
    withoutSignatureReason: value.withoutSignatureReason,
    withoutSignatureDetail: value.withoutSignatureDetail ?? "",
  };
}

function getDraftResetKey(value: AppointmentCompletion | null): string {
  if (!value) {
    return "empty";
  }

  return JSON.stringify([
    value.receiverRelationship,
    value.receiverName,
    value.signatureDataUrl,
    value.withoutSignatureReason,
    value.withoutSignatureDetail ?? "",
  ]);
}

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) {
    return [];
  }

  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => !element.hasAttribute("hidden") && element.getAttribute("aria-hidden") !== "true");
}

export function AppointmentCompletionSheet({
  open,
  customerName,
  submitting,
  error,
  initialValue,
  onClose,
  onSubmit,
}: AppointmentCompletionSheetProps) {
  if (!open) {
    return null;
  }

  return (
    <AppointmentCompletionSheetDialog
      key={getDraftResetKey(initialValue)}
      customerName={customerName}
      submitting={submitting}
      error={error}
      initialValue={initialValue}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

function AppointmentCompletionSheetDialog({
  customerName,
  submitting,
  error,
  initialValue,
  onClose,
  onSubmit,
}: Omit<AppointmentCompletionSheetProps, "open">) {
  const dialogTitleId = useId();
  const dialogDescriptionId = useId();
  const errorSummaryId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);
  const [draft, setDraft] = useState<AppointmentCompletionDraft>(() => toDraft(initialValue));
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [hasSignature, setHasSignature] = useState(() => Boolean(initialValue?.signatureDataUrl));
  const [isDrawing, setIsDrawing] = useState(false);

  const errors = useMemo(() => {
    const receiverName = draft.receiverName.trim() ? null : "Escribe el nombre de quien recibió el servicio.";
    const withoutSignatureReason = hasSignature || draft.withoutSignatureReason ? null : "Selecciona un motivo si no habrá firma.";
    const withoutSignatureDetail = !hasSignature && draft.withoutSignatureReason === "Otro" && !draft.withoutSignatureDetail.trim()
      ? "Describe el motivo cuando eliges “Otro”."
      : null;

    return { receiverName, withoutSignatureReason, withoutSignatureDetail };
  }, [draft.receiverName, draft.withoutSignatureDetail, draft.withoutSignatureReason, hasSignature]);

  const validationSummary = useMemo(
    () => [errors.receiverName, errors.withoutSignatureReason, errors.withoutSignatureDetail].filter((value): value is string => Boolean(value)),
    [errors.receiverName, errors.withoutSignatureDetail, errors.withoutSignatureReason],
  );

  useEffect(() => {
    previousActiveElementRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusableElements = getFocusableElements(dialogRef.current);
      if (focusableElements.length === 0) {
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement;

      if (event.shiftKey) {
        if (activeElement === firstElement || !dialogRef.current?.contains(activeElement)) {
          event.preventDefault();
          lastElement.focus();
        }

        return;
      }

      if (activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousActiveElementRef.current?.focus();
    };
  }, [onClose, submitting]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.floor(bounds.width * pixelRatio));
    canvas.height = Math.max(1, Math.floor(bounds.height * pixelRatio));

    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    context.scale(pixelRatio, pixelRatio);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#0f172a";
    context.lineWidth = 2.5;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, bounds.width, bounds.height);

    if (initialValue?.signatureDataUrl) {
      const image = new Image();
      image.onload = () => {
        context.drawImage(image, 0, 0, bounds.width, bounds.height);
      };
      image.src = initialValue.signatureDataUrl;
    }
  }, [initialValue]);

  function getPoint(event: React.PointerEvent<HTMLCanvasElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    };
  }

  function saveSignature() {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const signatureDataUrl = canvas.toDataURL("image/png");
    setDraft((current) => ({
      ...current,
      signatureDataUrl,
      withoutSignatureReason: null,
      withoutSignatureDetail: "",
    }));
    setHasSignature(true);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      return;
    }

    event.preventDefault();
    const point = getPoint(event);
    canvas.setPointerCapture(event.pointerId);
    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineTo(point.x + 0.1, point.y + 0.1);
    context.stroke();
    setIsDrawing(true);
    saveSignature();
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawing) {
      return;
    }

    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      return;
    }

    event.preventDefault();
    const point = getPoint(event);
    context.lineTo(point.x, point.y);
    context.stroke();
    saveSignature();
  }

  function handlePointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawing) {
      return;
    }

    event.preventDefault();
    event.currentTarget.releasePointerCapture(event.pointerId);
    setIsDrawing(false);
  }

  function handleClearSignature() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      return;
    }

    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.restore();

    setDraft((current) => ({ ...current, signatureDataUrl: null }));
    setHasSignature(false);
  }

  async function handleSubmit() {
    setAttemptedSubmit(true);
    if (validationSummary.length > 0) {
      return;
    }

    await onSubmit({
      receiverRelationship: draft.receiverRelationship,
      receiverName: draft.receiverName.trim(),
      signatureDataUrl: hasSignature ? draft.signatureDataUrl : null,
      withoutSignatureReason: hasSignature ? null : draft.withoutSignatureReason,
      withoutSignatureDetail: hasSignature ? "" : draft.withoutSignatureDetail.trim(),
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/40 px-3 pb-4 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur-sm sm:px-4 sm:py-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogTitleId}
        aria-describedby={dialogDescriptionId}
        className="max-h-[calc(100vh-1rem)] w-full overflow-y-auto rounded-[2rem] bg-white px-4 pb-5 pt-4 shadow-2xl sm:max-h-[calc(100vh-3rem)] sm:max-w-2xl sm:px-5 sm:pt-5"
      >
        <div className="mx-auto max-w-md space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-3">
            <div className="min-w-0 space-y-1 pr-2">
              <h2 id={dialogTitleId} className="text-xl font-semibold text-slate-900">Finalizar servicio</h2>
              <p id={dialogDescriptionId} className="text-sm text-slate-500">Confirma quién recibió el trabajo de {customerName} y registra la firma si está disponible.</p>
            </div>
            <button type="button" aria-label="Cerrar" className="btn btn-circle btn-ghost min-h-11 min-w-11 shrink-0 self-start" onClick={onClose} disabled={submitting}>
              ✕
            </button>
          </div>

          {error ? <div role="alert" className="alert alert-error text-sm">{error}</div> : null}

          {attemptedSubmit && validationSummary.length > 0 ? (
            <div id={errorSummaryId} tabIndex={-1} className="alert alert-warning text-sm">
              <div>
                <p className="font-semibold">Antes de completar el servicio falta:</p>
                <ul className="mt-1 list-disc pl-4">
                  {validationSummary.map((message) => <li key={message}>{message}</li>)}
                </ul>
              </div>
            </div>
          ) : null}

          <div className="as-panel space-y-3 px-4 py-4">
            <div>
              <p className="as-eyebrow">Recepción del servicio</p>
              <h3 className="mt-1 text-base font-semibold text-slate-900">¿Quién recibió el trabajo?</h3>
            </div>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Relación</span>
              <select
                className="select select-bordered w-full"
                value={draft.receiverRelationship}
                onChange={(event) => setDraft((current) => ({ ...current, receiverRelationship: event.target.value as CompletionReceiverRelationship }))}
              >
                {receiverRelationshipOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Nombre de quien recibe</span>
              <input
                type="text"
                className={`input input-bordered w-full ${attemptedSubmit && errors.receiverName ? "input-error" : ""}`}
                value={draft.receiverName}
                onChange={(event) => setDraft((current) => ({ ...current, receiverName: event.target.value }))}
                placeholder="Ej. Pamela Marte"
              />
              {attemptedSubmit && errors.receiverName ? <span className="label-text mt-1 text-xs text-error">{errors.receiverName}</span> : null}
            </label>
          </div>

          <div className="as-panel space-y-3 px-4 py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="as-eyebrow">Firma de conformidad</p>
                <h3 className="mt-1 text-base font-semibold text-slate-900">Opcional, pero recomendada</h3>
              </div>
              <button type="button" className="btn btn-ghost btn-xs" onClick={handleClearSignature} disabled={submitting}>
                Limpiar
              </button>
            </div>

            <div className="rounded-[1.5rem] border border-dashed border-slate-300 bg-white p-3 shadow-inner">
              <canvas
                ref={canvasRef}
                className="block h-56 w-full touch-none rounded-[1rem] bg-white"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={handlePointerUp}
              />
            </div>

            <p className="text-xs text-slate-500">Pídele al cliente que firme con el dedo dentro del recuadro. Si no firma, selecciona el motivo debajo.</p>
          </div>

          {!hasSignature ? (
            <div className="as-panel space-y-3 px-4 py-4">
              <div>
                <p className="as-eyebrow">Si no hubo firma</p>
                <h3 className="mt-1 text-base font-semibold text-slate-900">Indica el motivo</h3>
              </div>

              <label className="form-control w-full">
                <span className="label-text mb-1 text-sm font-medium text-slate-600">Motivo sin firma</span>
                <select
                  className={`select select-bordered w-full ${attemptedSubmit && errors.withoutSignatureReason ? "select-error" : ""}`}
                  value={draft.withoutSignatureReason ?? ""}
                  onChange={(event) => setDraft((current) => ({
                    ...current,
                    withoutSignatureReason: (event.target.value || null) as CompletionWithoutSignatureReason | null,
                    withoutSignatureDetail: event.target.value === "Otro" ? current.withoutSignatureDetail : "",
                  }))}
                >
                  <option value="">Selecciona un motivo</option>
                  {noSignatureReasonOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
                {attemptedSubmit && errors.withoutSignatureReason ? <span className="label-text mt-1 text-xs text-error">{errors.withoutSignatureReason}</span> : null}
              </label>

              {draft.withoutSignatureReason === "Otro" ? (
                <label className="form-control w-full">
                  <span className="label-text mb-1 text-sm font-medium text-slate-600">Describe el motivo</span>
                  <textarea
                    className={`textarea textarea-bordered min-h-24 w-full ${attemptedSubmit && errors.withoutSignatureDetail ? "textarea-error" : ""}`}
                    value={draft.withoutSignatureDetail}
                    onChange={(event) => setDraft((current) => ({ ...current, withoutSignatureDetail: event.target.value }))}
                    placeholder="Ej. Recibió mantenimiento el encargado del local"
                  />
                  {attemptedSubmit && errors.withoutSignatureDetail ? <span className="label-text mt-1 text-xs text-error">{errors.withoutSignatureDetail}</span> : null}
                </label>
              ) : null}
            </div>
          ) : (
            <div className="rounded-[1.5rem] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              Firma capturada. Ya puedes completar el servicio.
            </div>
          )}

          <div className="grid gap-3 pb-safe">
            <button type="button" className="btn btn-primary min-h-12" disabled={submitting} onClick={() => void handleSubmit()}>
              {submitting ? "Guardando…" : "Guardar y completar servicio"}
            </button>
            <button type="button" className="btn btn-ghost min-h-11" disabled={submitting} onClick={onClose}>
              Volver
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
