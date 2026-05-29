"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { AppointmentFormSheet } from "@/components/appointment-form-sheet";
import { CustomerFormSheet } from "@/components/customer-form-sheet";
import { ServiceCard } from "@/components/service-card";
import { createAppointment, createCustomer, getAppointments, getCustomers, getTechnicians, updateAppointment, updateCustomer, ApiError } from "@/lib/api";
import { statuses } from "@/lib/appointment-utils";
import type { Appointment, AppointmentFormInput, Customer, CustomerFormInput, Technician } from "@/lib/types";

type CalendarView = "day" | "week" | "month";
type StatusFilter = "all" | Appointment["status"];

function getScheduledTimeValue(scheduledStart: string) {
  return new Date(Number(scheduledStart) || scheduledStart).getTime();
}

function isUpcomingAppointment(appointment: Appointment, now: number) {
  const scheduledTime = getScheduledTimeValue(appointment.scheduledStart);
  return scheduledTime >= now && appointment.status !== "Completado" && appointment.status !== "Cancelado";
}

function getRange(view: CalendarView) {
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);

  if (view === "day") {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  }

  if (view === "week") {
    const day = now.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    start.setDate(now.getDate() + diff);
    start.setHours(0, 0, 0, 0);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
  }

  if (view === "month") {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    end.setMonth(now.getMonth() + 1, 0);
    end.setHours(23, 59, 59, 999);
  }

  return { from: start.toISOString(), to: end.toISOString() };
}

export function HomeScreen() {
  const router = useRouter();
  const { me, isLoading: authLoading, logout, viewAsTechnician, clearViewAsTechnician } = useAuth();
  const [view, setView] = useState<CalendarView>("day");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [switchingView, setSwitchingView] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [customerFormOpen, setCustomerFormOpen] = useState(false);
  const [customerSubmitting, setCustomerSubmitting] = useState(false);
  const [customerError, setCustomerError] = useState<string | null>(null);

  const range = useMemo(() => getRange(view), [view]);
  const canManageAppointments = me?.effectiveRole === "Admin";
  const canViewAsTechnician = me?.actualRole === "Admin";
  const activeRole = me?.effectiveRole;
  const sortedAppointments = useMemo(
    () => [...appointments].sort((left, right) => getScheduledTimeValue(left.scheduledStart) - getScheduledTimeValue(right.scheduledStart)),
    [appointments],
  );
  const filteredAppointments = useMemo(
    () => (statusFilter === "all" ? sortedAppointments : sortedAppointments.filter((appointment) => appointment.status === statusFilter)),
    [sortedAppointments, statusFilter],
  );

  useEffect(() => {
    if (!authLoading && !me) {
      router.replace("/login");
    }
  }, [authLoading, me, router]);

  useEffect(() => {
    if (!me) {
      return;
    }

    let active = true;

    async function load() {
      setIsLoading(true);
      setError(null);

      try {
        const requests: [Promise<Appointment[]>, Promise<Technician[]>, Promise<Customer[]>] = [
          getAppointments(range.from, range.to),
          canViewAsTechnician ? getTechnicians() : Promise.resolve([]),
          canManageAppointments ? getCustomers() : Promise.resolve([]),
        ];

        const [appointmentsData, techniciansData, customersData] = await Promise.all(requests);

        if (!active) return;

        setAppointments(appointmentsData);
        setTechnicians(techniciansData);
        setCustomers(customersData);
      } catch (caught) {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/login");
          return;
        }
        setError(caught instanceof Error ? caught.message : "No se pudo cargar la agenda.");
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [canManageAppointments, canViewAsTechnician, me, range.from, range.to, router]);

  async function loadAll() {
    const [appointmentsData, techniciansData, customersData] = await Promise.all([
      getAppointments(range.from, range.to),
      canViewAsTechnician ? getTechnicians() : Promise.resolve([]),
      canManageAppointments ? getCustomers() : Promise.resolve([]),
    ]);

    setAppointments(appointmentsData);
    setTechnicians(techniciansData);
    setCustomers(customersData);
  }

  async function handleSubmit(input: AppointmentFormInput) {
    setSubmitting(true);
    setFormError(null);

    try {
      if (editing) {
        await updateAppointment(editing.id, input);
      } else {
        await createAppointment(input);
      }

      setFormOpen(false);
      setEditing(null);
      await loadAll();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }
      setFormError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo guardar el servicio.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateCustomer(input: CustomerFormInput) {
    setCustomerSubmitting(true);
    setCustomerError(null);

    try {
      await createCustomer(input);
      await loadAll();
      setCustomerFormOpen(false);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }

      setCustomerError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo crear el cliente.");
    } finally {
      setCustomerSubmitting(false);
    }
  }

  async function handleUpdateCustomer(id: string, input: CustomerFormInput) {
    setCustomerSubmitting(true);
    setCustomerError(null);

    try {
      await updateCustomer(id, input);
      await loadAll();
      setCustomerFormOpen(false);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }

      setCustomerError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo actualizar el cliente.");
    } finally {
      setCustomerSubmitting(false);
    }
  }

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  async function handleViewAsChange(technicianId: string) {
    setSwitchingView(true);
    setError(null);

    try {
      if (!technicianId) {
        await clearViewAsTechnician();
      } else {
        await viewAsTechnician(technicianId);
      }
    } catch (caught) {
      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo cambiar la vista.");
    } finally {
      setSwitchingView(false);
    }
  }

  const nextService = useMemo(() => {
    const now = Date.now();
    return sortedAppointments.find((appointment) => isUpcomingAppointment(appointment, now)) ?? sortedAppointments[0];
  }, [sortedAppointments]);

  if (authLoading || !me) {
    return <div className="app-surface min-h-screen"><div className="mx-auto max-w-md px-4 py-6"><div className="skeleton h-40 w-full rounded-[2rem]" /></div></div>;
  }

  return (
    <AppShell
      title={activeRole === "Admin" ? "Agenda operativa" : "Mi día"}
      subtitle={activeRole === "Admin" ? "Planifica, reasigna y controla conflictos." : "Revisa tus servicios y completa avances."}
    >
      <section className="rounded-[1.75rem] border border-white/70 bg-white p-4 shadow-sm">
        <div className="grid gap-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Sesión activa</p>
              <p className="mt-1 text-sm text-slate-600">
                {me.username} · {me.actualRole === "Admin" ? "Administrador" : me.technicianName ?? "Técnico"}
              </p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void handleLogout()}>
              Salir
            </button>
          </div>

          {canViewAsTechnician ? (
            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Ver como</span>
              <select
                className="select select-bordered w-full"
                disabled={switchingView}
                value={me.isViewingAsTechnician ? me.technicianId ?? "" : ""}
                onChange={(event) => void handleViewAsChange(event.target.value)}
              >
                <option value="">Administrador</option>
                {technicians.map((technician) => (
                  <option key={technician.id} value={technician.id}>
                    {technician.name}
                  </option>
                ))}
              </select>
              {me.isViewingAsTechnician ? (
                <span className="label-text mt-1 text-xs text-primary">Ahora estás viendo la app como técnico.</span>
              ) : null}
            </label>
          ) : (
            <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Vista técnica activa para {me.technicianName ?? me.username}.
            </div>
          )}
        </div>
      </section>

      <section className="flex items-center justify-between gap-3 rounded-[1.75rem] border border-white/70 bg-white p-4 shadow-sm">
        <div className="join">
          {(["day", "week", "month"] as const).map((value) => (
            <button key={value} type="button" className={`btn join-item btn-sm ${view === value ? "btn-primary" : "btn-ghost"}`} onClick={() => setView(value)}>
              {value === "day" ? "Hoy" : value === "week" ? "Semana" : "Mes"}
            </button>
          ))}
        </div>

        {canManageAppointments ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setCustomerFormOpen(true);
                setCustomerError(null);
              }}
            >
              Clientes
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setFormOpen(true); setFormError(null); }}>
              Nuevo servicio
            </button>
          </div>
        ) : null}
      </section>

      {activeRole === "Technician" && nextService ? (
        <Link href={`/servicios/${nextService.id}`} className="block rounded-[1.75rem] bg-primary p-5 text-white shadow-sm transition hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30">
          <p className="text-xs uppercase tracking-[0.25em] text-white">Próximo trabajo</p>
          <p className="mt-2 text-xl font-semibold text-white">{nextService.customerName}</p>
          <p className="mt-1 text-sm text-white">{nextService.address}</p>
          <p className="mt-3 text-sm font-medium text-white">
            {new Date(Number(nextService.scheduledStart) || nextService.scheduledStart).toLocaleDateString("es-DO", {
              weekday: "short",
              day: "numeric",
              month: "short",
            })}{" "}
            ·{" "}
            {new Date(Number(nextService.scheduledStart) || nextService.scheduledStart).toLocaleTimeString("es-DO", {
              hour: "numeric",
              minute: "2-digit",
            })}
          </p>
        </Link>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-col gap-3 rounded-[1.75rem] border border-white/70 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-[0.25em] text-slate-500">
            {activeRole === "Admin" ? "Agenda" : "Trabajos asignados"}
            </h2>
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            <label className="form-control flex flex-row items-center gap-2">
            <span className="label-text text-xs font-medium uppercase tracking-wide text-slate-500">
              Estado
            </span>

              <select
                className="select select-bordered select-sm min-w-44"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
  >
                <option value="all">Todos</option>
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status === "EnCamino" ? "En Camino" : status}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {error ? <div className="alert alert-error text-sm">{error}</div> : null}
        {isLoading ? <div className="skeleton h-36 w-full rounded-[1.75rem]" /> : null}

        {!isLoading && !error && filteredAppointments.length === 0 ? (
          <div className="rounded-[1.75rem] border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            {statusFilter === "all" ? "No hay servicios para este rango." : "No hay servicios con ese estado en este rango."}
          </div>
        ) : null}

        {!isLoading && !error
          ? filteredAppointments.map((appointment) => (
              <ServiceCard
                key={appointment.id}
                appointment={appointment}
                href={`/servicios/${appointment.id}`}
                onEdit={
                  canManageAppointments
                    ? () => {
                        setEditing(appointment);
                        setFormOpen(true);
                        setFormError(null);
                      }
                    : undefined
                }
              />
            ))
          : null}
      </section>

      {canManageAppointments ? (
        <AppointmentFormSheet
          key={`${editing?.id ?? "new-appointment"}-${formOpen ? "open" : "closed"}`}
          open={formOpen}
          customers={customers}
          technicians={technicians}
          appointment={editing}
          submitting={submitting}
          error={formError}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
            setFormError(null);
          }}
          onSubmit={handleSubmit}
        />
      ) : null}

      {canManageAppointments ? (
        <CustomerFormSheet
          open={customerFormOpen}
          customers={customers}
          submitting={customerSubmitting}
          error={customerError}
          onClose={() => {
            setCustomerFormOpen(false);
            setCustomerError(null);
          }}
          onCreate={handleCreateCustomer}
          onUpdate={handleUpdateCustomer}
        />
      ) : null}
    </AppShell>
  );
}
