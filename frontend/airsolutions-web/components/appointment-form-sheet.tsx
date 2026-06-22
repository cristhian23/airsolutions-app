"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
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

function getAllowedStatusesForForm(appointment?: Appointment | null): readonly AppointmentFormInput["status"][] {
  if (appointment) {
    return statuses.filter((status) => status === "Pendiente" || status === "Confirmado");
  }

  return statuses.filter((status) => status === "Pendiente" || status === "Confirmado");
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
  const dialogTitleId = useId();
  const dialogDescriptionId = useId();
  const customerErrorId = useId();
  const technicianErrorId = useId();
  const serviceTypesErrorId = useId();
  const addressErrorId = useId();
  const mapLinkErrorId = useId();
  const errorSummaryId = useId();
  const customerInputRef = useRef<HTMLInputElement>(null);
  const technicianInputRef = useRef<HTMLInputElement>(null);
  const serviceTypesRef = useRef<HTMLInputElement>(null);
  const addressInputRef = useRef<HTMLInputElement>(null);
  const mapLinkInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const serverErrorRef = useRef<HTMLDivElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);
  const customerOptions = useMemo<SearchOption[]>(() => customers.map((customer) => ({ value: customer.id, label: customer.name })), [customers]);
  const technicianOptions = useMemo<SearchOption[]>(() => technicians.map((technician) => ({ value: technician.id, label: technician.name })), [technicians]);
  const availableStatuses = useMemo(() => getAllowedStatusesForForm(appointment), [appointment]);
  const [form, setForm] = useState<AppointmentFormInput>(() => (appointment ? toFormInput(appointment) : getInitialFormInput()));
  const [customerSearch, setCustomerSearch] = useState(() => getLabelByValue(customerOptions, appointment?.customerId ?? ""));
  const [technicianSearch, setTechnicianSearch] = useState(() => getLabelByValue(technicianOptions, appointment?.technicianId ?? ""));
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);

  const title = useMemo(() => (appointment ? "Editar servicio" : "Nuevo servicio"), [appointment]);
  const parsedMapLink = useMemo(() => parseMapLink(form.mapLink), [form.mapLink]);
  const errors = useMemo(
    () => ({
      customerId: form.customerId ? null : "Selecciona un cliente de la lista.",
      technicianId: form.technicianId ? null : "Selecciona un técnico de la lista.",
      serviceTypes: form.serviceTypes.length > 0 ? null : "Selecciona al menos un tipo de servicio.",
      address: form.address.trim() ? null : "La dirección es obligatoria.",
      mapLink: form.mapLink.trim() && !parsedMapLink ? "Coloca un link válido de Google Maps." : null,
    }),
    [form.address, form.customerId, form.mapLink, form.serviceTypes, form.technicianId, parsedMapLink],
  );
  const hasValidationErrors = Object.values(errors).some(Boolean);
  const shouldShowValidation = attemptedSubmit;
  const isSubmitDisabled = submitting;
  const validationSummary = [
    errors.customerId,
    errors.technicianId,
    errors.serviceTypes,
    errors.address,
    errors.mapLink,
  ].filter((value): value is string => Boolean(value));

  useEffect(() => {
    if (!open) {
      return;
    }

    previousActiveElementRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    customerInputRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (!submitting) {
          event.preventDefault();
          onClose();
        }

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
  }, [onClose, open, submitting]);

  useEffect(() => {
    if (error) {
      serverErrorRef.current?.focus();
    }
  }, [error]);

  useEffect(() => {
    if (!attemptedSubmit || !hasValidationErrors) {
      return;
    }

    errorSummaryRef.current?.focus();
  }, [attemptedSubmit, hasValidationErrors]);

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

  function focusFirstInvalidField() {
    if (errors.customerId) {
      customerInputRef.current?.focus();
      return;
    }

    if (errors.technicianId) {
      technicianInputRef.current?.focus();
      return;
    }

    if (errors.serviceTypes) {
      serviceTypesRef.current?.focus();
      return;
    }

    if (errors.address) {
      addressInputRef.current?.focus();
      return;
    }

    if (errors.mapLink) {
      mapLinkInputRef.current?.focus();
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttemptedSubmit(true);

    if (hasValidationErrors) {
      focusFirstInvalidField();
      return;
    }

    await onSubmit(form);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-slate-950/35 backdrop-blur-sm sm:items-start sm:justify-center sm:px-4 sm:py-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogTitleId}
        aria-describedby={dialogDescriptionId}
        className="max-h-[94vh] w-full overflow-y-auto rounded-t-[2rem] bg-white px-4 pb-5 pt-4 shadow-2xl sm:max-h-[calc(100vh-3rem)] sm:max-w-2xl sm:rounded-[2rem] sm:px-5 sm:pt-5"
      >
        <div className="mx-auto max-w-md space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id={dialogTitleId} className="text-xl font-semibold text-slate-900">{title}</h2>
              <p id={dialogDescriptionId} className="text-sm text-slate-500">Completa los datos principales de la visita.</p>
            </div>
            <button type="button" aria-label="Cerrar" className="btn btn-circle btn-ghost min-h-11 min-w-11" onClick={onClose}>
              ✕
            </button>
          </div>

          {error ? <div ref={serverErrorRef} role="alert" tabIndex={-1} className="alert alert-error text-sm">{error}</div> : null}

          {shouldShowValidation && hasValidationErrors ? (
            <div ref={errorSummaryRef} id={errorSummaryId} role="alert" tabIndex={-1} className="alert alert-warning text-sm">
              <div>
                <p className="font-semibold">Revisa los campos obligatorios antes de guardar.</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {validationSummary.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}

          <form className="grid gap-3.5" onSubmit={(event) => void handleSubmit(event)} noValidate>
            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Cliente</span>
                <input
                  ref={customerInputRef}
                  list="customer-options"
                  className="input input-bordered min-h-12 w-full text-base"
                  value={customerSearch}
                  onChange={(event) => handleCustomerSearchChange(event.target.value)}
                  placeholder="Escribe y selecciona un cliente"
                  aria-invalid={shouldShowValidation && Boolean(errors.customerId)}
                  aria-describedby={shouldShowValidation && errors.customerId ? customerErrorId : undefined}
                />
              <datalist id="customer-options">
                {customerOptions.map((customer) => (
                  <option key={customer.value} value={customer.label} />
                ))}
              </datalist>
              {shouldShowValidation && errors.customerId ? <span id={customerErrorId} className="label-text mt-1 text-xs text-amber-600">{errors.customerId}</span> : null}
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Técnico</span>
              <input
                ref={technicianInputRef}
                list="technician-options"
                className="input input-bordered min-h-12 w-full text-base"
                value={technicianSearch}
                onChange={(event) => handleSearchInputChange(event.target.value, technicianOptions, "technicianId", setTechnicianSearch)}
                placeholder="Escribe y selecciona un técnico"
                aria-invalid={shouldShowValidation && Boolean(errors.technicianId)}
                aria-describedby={shouldShowValidation && errors.technicianId ? technicianErrorId : undefined}
              />
              <datalist id="technician-options">
                {technicianOptions.map((technician) => (
                  <option key={technician.value} value={technician.label} />
                ))}
              </datalist>
              {shouldShowValidation && errors.technicianId ? <span id={technicianErrorId} className="label-text mt-1 text-xs text-amber-600">{errors.technicianId}</span> : null}
            </label>

            <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
              <label className="form-control w-full">
                <span className="label-text mb-1 text-sm font-medium text-slate-600">Fecha</span>
                <input
                  type="date"
                  className="input input-bordered min-h-12 w-full text-base"
                  value={form.scheduledDate}
                  onChange={(event) => setForm((current) => ({ ...current, scheduledDate: event.target.value }))}
                />
              </label>
              <label className="form-control w-full">
                <span className="label-text mb-1 text-sm font-medium text-slate-600">Hora</span>
                <input
                  type="time"
                  className="input input-bordered min-h-12 w-full text-base"
                  value={form.scheduledTime}
                  onChange={(event) => setForm((current) => ({ ...current, scheduledTime: event.target.value }))}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] md:items-start">
              <div className="form-control w-full">
                <span className="label-text mb-1 text-sm font-medium text-slate-600">Servicios</span>
                <div
                  className={`rounded-[1.25rem] border bg-white p-2 ${shouldShowValidation && errors.serviceTypes ? "border-amber-300 ring-1 ring-amber-200" : "border-slate-200"}`}
                  aria-invalid={shouldShowValidation && Boolean(errors.serviceTypes)}
                  aria-describedby={shouldShowValidation && errors.serviceTypes ? serviceTypesErrorId : undefined}
                >
                  <div className="grid gap-2">
                    {serviceTypes.map((serviceType, index) => {
                      const checked = form.serviceTypes.includes(serviceType);

                      return (
                        <label
                          key={serviceType}
                          className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-[1rem] border px-3 py-3 text-sm transition ${checked ? "border-primary bg-primary/5 text-slate-900" : "border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"}`}
                        >
                          <input
                            ref={index === 0 ? serviceTypesRef : undefined}
                            type="checkbox"
                            className="checkbox checkbox-primary checkbox-sm"
                            checked={checked}
                            onChange={(event) =>
                              setForm((current) => ({
                                ...current,
                                serviceTypes: event.target.checked
                                  ? [...current.serviceTypes, serviceType]
                                  : current.serviceTypes.filter((value) => value !== serviceType),
                              }))
                            }
                          />
                          <span className="font-medium">{serviceType}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <span id={shouldShowValidation && errors.serviceTypes ? serviceTypesErrorId : undefined} className={`label-text mt-1 text-xs ${shouldShowValidation && errors.serviceTypes ? "text-amber-600" : "text-slate-500"}`}>
                  {shouldShowValidation && errors.serviceTypes ? errors.serviceTypes : "Selecciona uno o varios servicios."}
                </span>
              </div>

              <label className="form-control w-full">
                <span className="label-text mb-1 text-sm font-medium text-slate-600">Prioridad</span>
                <select
                  className="select select-bordered min-h-12 w-full text-base"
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
                className="select select-bordered min-h-12 w-full text-base"
                value={form.status}
                onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as AppointmentFormInput["status"] }))}
              >
                {availableStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Dirección</span>
              <input
                ref={addressInputRef}
                type="text"
                className="input input-bordered min-h-12 w-full text-base"
                value={form.address}
                onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                placeholder="Av. John F. Kennedy 20"
                aria-invalid={shouldShowValidation && Boolean(errors.address)}
                aria-describedby={shouldShowValidation && errors.address ? addressErrorId : undefined}
              />
              {shouldShowValidation && errors.address ? <span id={addressErrorId} className="label-text mt-1 text-xs text-error">{errors.address}</span> : null}
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Link de Google Maps</span>
              <input
                ref={mapLinkInputRef}
                type="text"
                className="input input-bordered min-h-12 w-full text-base"
                value={form.mapLink}
                onChange={(event) => setForm((current) => ({ ...current, mapLink: event.target.value }))}
                placeholder="Colocar el link de Google map"
                aria-invalid={shouldShowValidation && Boolean(errors.mapLink)}
                aria-describedby={mapLinkErrorId}
              />
              <span id={mapLinkErrorId} className={`label-text mt-1 text-xs ${errors.mapLink ? "text-error" : "text-slate-500"}`}>
                {errors.mapLink ?? "Pega aquí el enlace del lugar para abrirlo directo en Google Maps."}
              </span>
              {parsedMapLink ? (
                <a
                  href={parsedMapLink}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline mt-2 min-h-11 w-full sm:w-fit"
                >
                  🗺️ Abrir mapa
                </a>
              ) : null}
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Notas</span>
              <textarea
                className="textarea textarea-bordered min-h-28 w-full text-base"
                value={form.notes}
                onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                placeholder="Observaciones del servicio"
              />
            </label>
          

            <div className="sticky bottom-0 -mx-4 grid gap-3 border-t border-slate-200/80 bg-white px-4 pt-3 sm:static sm:mx-0 sm:border-t-0 sm:bg-transparent sm:px-0 sm:pt-2">
            <button type="submit" className="btn btn-primary min-h-12 w-full" disabled={isSubmitDisabled}>
              {submitting ? "Guardando..." : "Guardar servicio"}
            </button>
            <button type="button" className="btn btn-ghost min-h-12 w-full" onClick={onClose}>
              Cancelar
            </button>
          </div>
          </form>
        </div>
      </div>
    </div>
  );
}
