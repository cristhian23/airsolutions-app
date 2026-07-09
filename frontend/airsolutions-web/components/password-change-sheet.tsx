"use client";

import { useEffect, useMemo, useRef, useState } from "react";

interface PasswordChangeSheetProps {
  open: boolean;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (input: { currentPassword: string; newPassword: string }) => Promise<void>;
}

export function PasswordChangeSheet({ open, submitting, error, onClose, onSubmit }: PasswordChangeSheetProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const localError = useMemo(() => {
    if (!confirmPassword) {
      return null;
    }

    return newPassword === confirmPassword ? null : "La confirmación no coincide con la nueva clave.";
  }, [confirmPassword, newPassword]);

  useEffect(() => {
    if (!open) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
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

  if (!open) return null;

  async function handleSubmit() {
    await onSubmit({ currentPassword, newPassword });
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  const isSubmitDisabled = submitting || !currentPassword || !newPassword || !confirmPassword || Boolean(localError);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/35 px-3 pb-4 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur-sm sm:px-4 sm:py-6">
      <div role="dialog" aria-modal="true" className="max-h-[calc(100vh-1rem)] w-full overflow-y-auto rounded-[2rem] bg-white p-5 shadow-2xl sm:max-h-[calc(100vh-3rem)] sm:max-w-xl">
        <div className="mx-auto max-w-md space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-3">
            <div className="min-w-0 space-y-1 pr-2">
              <h2 className="text-xl font-semibold text-slate-900">Cambiar mi clave</h2>
              <p className="text-sm text-slate-500">Actualiza tu contraseña sin salir de la app.</p>
            </div>
            <button ref={closeButtonRef} type="button" className="btn btn-circle btn-ghost btn-sm shrink-0 self-start" onClick={onClose}>
              ✕
            </button>
          </div>

          {error ? <div className="alert alert-error text-sm">{error}</div> : null}
          {localError ? <div className="alert alert-error text-sm">{localError}</div> : null}

          <div className="grid gap-3">
            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Clave actual</span>
              <input type="password" className="input input-bordered w-full" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} placeholder="Tu clave actual" />
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Nueva clave</span>
              <input type="password" className="input input-bordered w-full" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Nueva clave" />
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Confirmar nueva clave</span>
              <input type="password" className="input input-bordered w-full" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Repite la nueva clave" />
            </label>
          </div>

          <div className="grid gap-3 pt-2">
            <button type="button" className="btn btn-primary" disabled={isSubmitDisabled} onClick={() => void handleSubmit()}>
              {submitting ? "Guardando..." : "Cambiar clave"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
