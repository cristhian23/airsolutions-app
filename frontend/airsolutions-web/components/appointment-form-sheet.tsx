"use client";

import { useMemo, useState } from "react";
import { getInitialFormInput, priorities, serviceTypes, statuses } from "@/lib/appointment-utils";
import { buildGoogleMapsUrl, parseCoordinatesInput, toCoordinatesInput } from "@/lib/location-utils";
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
    coordinates: toCoordinatesInput(appointment.latitude, appointment.longitude),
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
  const parsedCoordinates = useMemo(() => parseCoordinatesInput(form.coordinates), [form.coordinates]);
  const coordinatesError = form.coordinates.trim() && !parsedCoordinates ? "Usa el formato 18.515276, -69.880515" : null;
  const isSubmitDisabled =
    submitting ||
    !form.customerId ||
    !form.technicianId ||
    !form.address.trim() ||
    form.serviceTypes.length === 0 ||
    Boolean(coordinatesError);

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
                onChange={(event) => handleSearchInputChange(event.target.value, customerOptions, "customerId", setCustomerSearch)}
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
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Coordenadas</span>
              <input
                type="text"
                className="input input-bordered w-full"
                value={form.coordinates}
                onChange={(event) => setForm((current) => ({ ...current, coordinates: event.target.value }))}
                placeholder="18.515276, -69.880515"
              />
              <span className={`label-text mt-1 text-xs ${coordinatesError ? "text-error" : "text-slate-500"}`}>
                {coordinatesError ?? "Escribe latitud y longitud separadas por coma."}
              </span>
              {parsedCoordinates ? (
                <a
                  href={buildGoogleMapsUrl(parsedCoordinates.latitude, parsedCoordinates.longitude)}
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
