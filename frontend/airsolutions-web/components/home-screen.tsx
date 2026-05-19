"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { AppointmentFormSheet } from "@/components/appointment-form-sheet";
import { ServiceCard } from "@/components/service-card";
import { createAppointment, getAppointments, getCustomers, getTechnicians, updateAppointment, ApiError } from "@/lib/api";
import type { Appointment, AppointmentFormInput, Customer, Technician } from "@/lib/types";

type CalendarView = "day" | "week" | "month";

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

  const range = useMemo(() => getRange(view), [view]);
  const canManageAppointments = me?.effectiveRole === "Admin";
  const canViewAsTechnician = me?.actualRole === "Admin";
  const activeRole = me?.effectiveRole;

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

  const nextService = appointments[0];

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
              {value === "day" ? "Día" : value === "week" ? "Semana" : "Mes"}
            </button>
          ))}
        </div>

        {canManageAppointments ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setFormOpen(true); setFormError(null); }}>
            Nuevo servicio
          </button>
        ) : null}
      </section>

      {activeRole === "Technician" && nextService ? (
        <section className="rounded-[1.75rem] bg-primary p-5 text-white shadow-sm">
          <p className="text-xs uppercase tracking-[0.25em] text-white/70">Próximo trabajo</p>
          <p className="mt-2 text-xl font-semibold">{nextService.customerName}</p>
          <p className="mt-1 text-sm text-white/80">{nextService.address}</p>
        </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-[0.25em] text-slate-500">
            {activeRole === "Admin" ? "Agenda" : "Trabajos asignados"}
          </h2>
          <Link href="/notificaciones" className="text-sm font-medium text-primary">
            Ver notificaciones
          </Link>
        </div>

        {error ? <div className="alert alert-error text-sm">{error}</div> : null}
        {isLoading ? <div className="skeleton h-36 w-full rounded-[1.75rem]" /> : null}

        {!isLoading && !error && appointments.length === 0 ? (
          <div className="rounded-[1.75rem] border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No hay servicios para este rango.
          </div>
        ) : null}

        {!isLoading && !error
          ? appointments.map((appointment) => (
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
    </AppShell>
  );
}
