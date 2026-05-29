"use client";

import { useMemo, useState } from "react";
import { getInitialFormInput, priorities, serviceTypes, statuses } from "@/lib/appointment-utils";
import { buildGoogleMapsUrl, parseMapLink } from "@/lib/location-utils";
import type { Appointment, AppointmentFormInput, Customer, Technician } from "@/lib/types";

interface SearchOption {
  value: string;
  label: string;
}

interface AppointmentFormSheetProps {
  open: boolean;
  customers: Customer[];
  technicians: Technician[];
  appointment?: Appointment | null;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (input: AppointmentFormInput) => Promise<void>;
}

function toFormInput(appointment: Appointment): AppointmentFormInput {
  const start = new Date(appointment.scheduledStart);
  const pad = (value: number) => value.toString().padStart(2, "0");

  return {
    customerId: appointment.customerId,
    technicianId: appointment.technicianId,
    scheduledDate: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
    scheduledTime: `${pad(start.getHours())}:${pad(start.getMinutes())}`,
    serviceTypes: appointment.serviceTypes,
    priority: appointment.priority,
    address: appointment.address,
    mapLink: appointment.mapLink ?? (appointment.latitude !== null && appointment.longitude !== null
      ? buildGoogleMapsUrl(appointment.latitude, appointment.longitude)
      : ""),
    notes: appointment.notes,
    status: appointment.status,
  };
}

function getLabelByValue(options: SearchOption[], value: string): string {
  return options.find((option) => option.value === value)?.label ?? "";
}

function collectSelectedValues(event: React.ChangeEvent<HTMLSelectElement>): AppointmentFormInput["serviceTypes"] {
  return Array.from(event.target.selectedOptions, (option) => option.value as AppointmentFormInput["serviceTypes"][number]);
}

function getCustomerMapLink(customers: Customer[], customerId: string): string {
  return customers.find((customer) => customer.id === customerId)?.mapLink ?? "";
}

export function AppointmentFormSheet({
  open,
  customers,
  technicians,
  appointment,
  submitting,
  error,
  onClose,
  onSubmit,
}: AppointmentFormSheetProps) {
  const customerOptions = useMemo<SearchOption[]>(() => customers.map((customer) => ({ value: customer.id, label: customer.name })), [customers]);
  const technicianOptions = useMemo<SearchOption[]>(() => technicians.map((technician) => ({ value: technician.id, label: technician.name })), [technicians]);
  const [form, setForm] = useState<AppointmentFormInput>(() => (appointment ? toFormInput(appointment) : getInitialFormInput()));
  const [customerSearch, setCustomerSearch] = useState(() => getLabelByValue(customerOptions, appointment?.customerId ?? ""));
  const [technicianSearch, setTechnicianSearch] = useState(() => getLabelByValue(technicianOptions, appointment?.technicianId ?? ""));

  const title = useMemo(() => (appointment ? "Editar servicio" : "Nuevo servicio"), [appointment]);
  const parsedMapLink = useMemo(() => parseMapLink(form.mapLink), [form.mapLink]);
  const mapLinkError = form.mapLink.trim() && !parsedMapLink ? "Coloca un link válido de Google Maps." : null;
  const isSubmitDisabled =
    submitting ||
    !form.customerId ||
    !form.technicianId ||
    !form.address.trim() ||
    form.serviceTypes.length === 0 ||
    Boolean(mapLinkError);

  function handleSearchInputChange(
    value: string,
    options: SearchOption[],
    key: "customerId" | "technicianId",
    setSearch: React.Dispatch<React.SetStateAction<string>>,
  ) {
    setSearch(value);

    const normalizedValue = value.trim().toLowerCase();
    const selectedOption = options.find((option) => option.label.trim().toLowerCase() === normalizedValue);

    setForm((current) => ({
      ...current,
      [key]: selectedOption?.value ?? "",
    }));
  }

  function handleCustomerSearchChange(value: string) {
    setCustomerSearch(value);

    const normalizedValue = value.trim().toLowerCase();
    const selectedOption = customerOptions.find((option) => option.label.trim().toLowerCase() === normalizedValue);

    setForm((current) => {
      if (!value.trim()) {
        return {
          ...current,
          customerId: "",
          mapLink: "",
        };
      }

      if (!selectedOption) {
        return {
          ...current,
          customerId: "",
          mapLink: "",
        };
      }

      return {
        ...current,
        customerId: selectedOption.value,
        mapLink: getCustomerMapLink(customers, selectedOption.value),
      };
    });
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-slate-950/35 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-[2rem] bg-white p-5 shadow-2xl">
        <div className="mx-auto max-w-md space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
              <p className="text-sm text-slate-500">Completa los datos principales de la visita.</p>
            </div>
            <button type="button" className="btn btn-circle btn-ghost btn-sm" onClick={onClose}>
              ✕
            </button>
          </div>

          {error ? <div className="alert alert-error text-sm">{error}</div> : null}

          <div className="grid gap-3">
            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Cliente</span>
                <input
                  list="customer-options"
                  className="input input-bordered w-full"
                  value={customerSearch}
                  onChange={(event) => handleCustomerSearchChange(event.target.value)}
                  placeholder="Escribe y selecciona un cliente"
                />
              <datalist id="customer-options">
                {customerOptions.map((customer) => (
                  <option key={customer.value} value={customer.label} />
                ))}
              </datalist>
              {!form.customerId ? <span className="label-text mt-1 text-xs text-amber-600">Selecciona un cliente de la lista.</span> : null}
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Técnico</span>
              <input
                list="technician-options"
                className="input input-bordered w-full"
                value={technicianSearch}
                onChange={(event) => handleSearchInputChange(event.target.value, technicianOptions, "technicianId", setTechnicianSearch)}
                placeholder="Escribe y selecciona un técnico"
              />
              <datalist id="technician-options">
                {technicianOptions.map((technician) => (
                  <option key={technician.value} value={technician.label} />
                ))}
              </datalist>
              {!form.technicianId ? <span className="label-text mt-1 text-xs text-amber-600">Selecciona un técnico de la lista.</span> : null}
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="form-control w-full">
                <span className="label-text mb-1 text-sm font-medium text-slate-600">Fecha</span>
                <input
                  type="date"
                  className="input input-bordered w-full"
                  value={form.scheduledDate}
                  onChange={(event) => setForm((current) => ({ ...current, scheduledDate: event.target.value }))}
                />
              </label>
              <label className="form-control w-full">
                <span className="label-text mb-1 text-sm font-medium text-slate-600">Hora</span>
                <input
                  type="time"
                  className="input input-bordered w-full"
                  value={form.scheduledTime}
                  onChange={(event) => setForm((current) => ({ ...current, scheduledTime: event.target.value }))}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="form-control w-full">
                <span className="label-text mb-1 text-sm font-medium text-slate-600">Servicios</span>
                <select
                  multiple
                  className="select select-bordered min-h-32 w-full"
                  value={form.serviceTypes}
                  onChange={(event) => setForm((current) => ({ ...current, serviceTypes: collectSelectedValues(event) }))}
                >
                  {serviceTypes.map((serviceType) => (
                    <option key={serviceType} value={serviceType}>
                      {serviceType}
                    </option>
                  ))}
                </select>
                <span className="label-text mt-1 text-xs text-slate-500">Selecciona uno o varios servicios.</span>
              </label>

              <label className="form-control w-full">
                <span className="label-text mb-1 text-sm font-medium text-slate-600">Prioridad</span>
                <select
                  className="select select-bordered w-full"
                  value={form.priority}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, priority: event.target.value as AppointmentFormInput["priority"] }))
                  }
                >
                  {priorities.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Estado</span>
              <select
                className="select select-bordered w-full"
                value={form.status}
                onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as AppointmentFormInput["status"] }))}
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Dirección</span>
              <input
                type="text"
                className="input input-bordered w-full"
                value={form.address}
                onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                placeholder="Av. John F. Kennedy 20"
              />
              {!form.address.trim() ? <span className="label-text mt-1 text-xs text-error">La dirección es obligatoria.</span> : null}
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Link de Google Maps</span>
              <input
                type="text"
                className="input input-bordered w-full"
                value={form.mapLink}
                onChange={(event) => setForm((current) => ({ ...current, mapLink: event.target.value }))}
                placeholder="Colocar el link de Google map"
              />
              <span className={`label-text mt-1 text-xs ${mapLinkError ? "text-error" : "text-slate-500"}`}>
                {mapLinkError ?? "Pega aquí el enlace del lugar para abrirlo directo en Google Maps."}
              </span>
              {parsedMapLink ? (
                <a
                  href={parsedMapLink}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm mt-2 w-fit"
                >
                  🗺️ Abrir mapa
                </a>
              ) : null}
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Notas</span>
              <textarea
                className="textarea textarea-bordered min-h-24 w-full"
                value={form.notes}
                onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                placeholder="Observaciones del servicio"
              />
            </label>
          </div>

          <div className="grid gap-3 pt-2">
            <button type="button" className="btn btn-primary" disabled={isSubmitDisabled} onClick={() => void onSubmit(form)}>
              {submitting ? "Guardando..." : "Guardar servicio"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
