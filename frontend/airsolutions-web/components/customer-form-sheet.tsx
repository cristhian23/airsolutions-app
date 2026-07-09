"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [form, setForm] = useState<CustomerFormInput>(emptyForm);

  const selectedCustomer = useMemo(
    () => customers.find((customer) => customer.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId],
  );
  const filteredCustomers = useMemo(() => {
    const normalizedSearch = customerSearch.trim().toLowerCase();

    if (!normalizedSearch) {
      return [];
    }

    return customers.filter((customer) => customer.name.trim().toLowerCase().includes(normalizedSearch));
  }, [customerSearch, customers]);
  const parsedMapLink = useMemo(() => parseMapLink(form.mapLink), [form.mapLink]);
  const mapLinkError = form.mapLink.trim() && !parsedMapLink ? "Coloca un link válido de Google Maps." : null;
  const isSubmitDisabled = submitting || !form.name.trim() || !form.phone.trim() || Boolean(mapLinkError);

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

  if (!open) return null;

  function handleNewCustomer() {
    setSelectedCustomerId(null);
    setCustomerSearch("");
    setForm(emptyForm);
  }

  function handleSelectCustomer(customer: Customer) {
    setSelectedCustomerId(customer.id);
    setForm(toFormInput(customer));
  }

  async function handleSubmit() {
    if (selectedCustomer) {
      await onUpdate(selectedCustomer.id, form);
      return;
    }

    await onCreate(form);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/35 px-3 pb-4 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur-sm sm:px-4 sm:py-6">
      <div role="dialog" aria-modal="true" className="max-h-[calc(100vh-1rem)] w-full overflow-y-auto rounded-[2rem] bg-white p-5 shadow-2xl sm:max-h-[calc(100vh-3rem)] sm:max-w-xl">
        <div className="mx-auto max-w-md space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-3">
            <div className="min-w-0 space-y-1 pr-2">
              <h2 className="text-xl font-semibold text-slate-900">Clientes</h2>
              <p className="text-sm text-slate-500">Crea, edita y guarda el link principal de Google Maps por cliente.</p>
            </div>
            <button ref={closeButtonRef} type="button" className="btn btn-circle btn-ghost btn-sm shrink-0 self-start" onClick={onClose}>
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
                onClick={handleNewCustomer}
              >
                Nuevo cliente
              </button>
            </div>

            <label className="form-control mb-3 w-full">
              <span className="label-text mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Buscar cliente</span>
              <input
                type="text"
                className="input input-bordered w-full"
                value={customerSearch}
                onChange={(event) => setCustomerSearch(event.target.value)}
                placeholder="Busca por nombre"
              />
            </label>

            <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
              {!customerSearch.trim() ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-sm text-slate-500">
                  Empieza a escribir para buscar un cliente guardado.
                </div>
              ) : null}

              {customerSearch.trim() && filteredCustomers.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-sm text-slate-500">
                  No encontramos clientes con ese nombre.
                </div>
              ) : null}

              {filteredCustomers.map((customer) => {
                const isSelected = customer.id === selectedCustomerId;

                return (
                  <button
                    key={customer.id}
                    type="button"
                    className={`w-full rounded-2xl border px-3 py-3 text-left transition ${isSelected ? "border-primary bg-primary/5" : "border-slate-200 bg-white hover:border-slate-300"}`}
                    onClick={() => handleSelectCustomer(customer)}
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
