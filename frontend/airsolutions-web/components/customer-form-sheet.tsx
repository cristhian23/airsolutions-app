"use client";

import { useEffect, useMemo, useState } from "react";
import { parseMapLink } from "@/lib/location-utils";
import type { Customer, CustomerFormInput } from "@/lib/types";

interface CustomerFormSheetProps {
  open: boolean;
  customers: Customer[];
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onCreate: (input: CustomerFormInput) => Promise<void>;
  onUpdate: (id: string, input: CustomerFormInput) => Promise<void>;
}

const emptyForm: CustomerFormInput = {
  name: "",
  phone: "",
  mapLink: "",
};

function toFormInput(customer: Customer): CustomerFormInput {
  return {
    name: customer.name,
    phone: customer.phone,
    mapLink: customer.mapLink ?? "",
  };
}

export function CustomerFormSheet({
  open,
  customers,
  submitting,
  error,
  onClose,
  onCreate,
  onUpdate,
}: CustomerFormSheetProps) {
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [form, setForm] = useState<CustomerFormInput>(emptyForm);

  const selectedCustomer = useMemo(
    () => customers.find((customer) => customer.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId],
  );
  const parsedMapLink = useMemo(() => parseMapLink(form.mapLink), [form.mapLink]);
  const mapLinkError = form.mapLink.trim() && !parsedMapLink ? "Coloca un link válido de Google Maps." : null;
  const isSubmitDisabled = submitting || !form.name.trim() || !form.phone.trim() || Boolean(mapLinkError);

  useEffect(() => {
    if (!open) {
      setSelectedCustomerId(null);
      setForm(emptyForm);
    }
  }, [open]);

  useEffect(() => {
    if (!selectedCustomerId) {
      return;
    }

    const currentCustomer = customers.find((customer) => customer.id === selectedCustomerId);
    if (!currentCustomer) {
      setSelectedCustomerId(null);
      setForm(emptyForm);
      return;
    }

    setForm(toFormInput(currentCustomer));
  }, [customers, selectedCustomerId]);

  if (!open) return null;

  async function handleSubmit() {
    if (selectedCustomer) {
      await onUpdate(selectedCustomer.id, form);
      return;
    }

    await onCreate(form);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-slate-950/35 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-[2rem] bg-white p-5 shadow-2xl">
        <div className="mx-auto max-w-md space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Clientes</h2>
              <p className="text-sm text-slate-500">Crea, edita y guarda el link principal de Google Maps por cliente.</p>
            </div>
            <button type="button" className="btn btn-circle btn-ghost btn-sm" onClick={onClose}>
              ✕
            </button>
          </div>

          {error ? <div className="alert alert-error text-sm">{error}</div> : null}

          <div className="rounded-[1.5rem] border border-slate-200 p-3">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-700">Clientes guardados</p>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => {
                  setSelectedCustomerId(null);
                  setForm(emptyForm);
                }}
              >
                Nuevo cliente
              </button>
            </div>

            <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
              {customers.map((customer) => {
                const isSelected = customer.id === selectedCustomerId;

                return (
                  <button
                    key={customer.id}
                    type="button"
                    className={`w-full rounded-2xl border px-3 py-3 text-left transition ${isSelected ? "border-primary bg-primary/5" : "border-slate-200 bg-white hover:border-slate-300"}`}
                    onClick={() => {
                      setSelectedCustomerId(customer.id);
                      setForm(toFormInput(customer));
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{customer.name}</p>
                        <p className="text-xs text-slate-500">{customer.phone}</p>
                      </div>
                      {customer.mapLink ? <span className="badge badge-outline badge-sm">Mapa</span> : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3">
            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Nombre</span>
              <input
                type="text"
                className="input input-bordered w-full"
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="Nombre del cliente"
              />
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Teléfono</span>
              <input
                type="text"
                className="input input-bordered w-full"
                value={form.phone}
                onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                placeholder="809-555-1101"
              />
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Link de Google Maps</span>
              <input
                type="text"
                className="input input-bordered w-full"
                value={form.mapLink}
                onChange={(event) => setForm((current) => ({ ...current, mapLink: event.target.value }))}
                placeholder="Pega aquí el link guardado del cliente"
              />
              <span className={`label-text mt-1 text-xs ${mapLinkError ? "text-error" : "text-slate-500"}`}>
                {mapLinkError ?? "Opcional. Se usará como valor por defecto al crear un servicio para este cliente."}
              </span>
              {parsedMapLink ? (
                <a href={parsedMapLink} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm mt-2 w-fit">
                  🗺️ Abrir mapa
                </a>
              ) : null}
            </label>
          </div>

          <div className="grid gap-3 pt-2">
            <button type="button" className="btn btn-primary" disabled={isSubmitDisabled} onClick={() => void handleSubmit()}>
              {submitting ? "Guardando..." : selectedCustomer ? "Actualizar cliente" : "Crear cliente"}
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
