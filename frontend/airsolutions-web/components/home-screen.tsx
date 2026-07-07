"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { AppointmentFormSheet } from "@/components/appointment-form-sheet";
import { CompanyUserFormSheet } from "@/components/company-user-form-sheet";
import { CustomerFormSheet } from "@/components/customer-form-sheet";
import { PasswordChangeSheet } from "@/components/password-change-sheet";
import { TechnicianLocationsSheet } from "@/components/technician-locations-sheet";
import { AdminDrawer } from "@/components/admin-drawer";
import { ServiceCard } from "@/components/service-card";
import { changeMyPassword, createAppointment, createCompanyUser, createCustomer, getAppointments, getCompanyUsers, getCustomers, getTechnicians, resetCompanyUserPassword, setCompanyUserStatus, updateAppointment, updateCompanyUser, updateCustomer, ApiError } from "@/lib/api";
import { formatAppointmentStatus, statuses } from "@/lib/appointment-utils";
import type { Appointment, AppointmentFormInput, CompanyUser, CompanyUserFormInput, CompanyUserUpdateInput, Customer, CustomerFormInput, Technician } from "@/lib/types";

type CalendarView = "day" | "week" | "month";
type StatusFilter = "all" | Appointment["status"];

function getScheduledTimeValue(scheduledStart: string) {
  return new Date(Number(scheduledStart) || scheduledStart).getTime();
}

function isUpcomingAppointment(appointment: Appointment, now: number) {
  const scheduledTime = getScheduledTimeValue(appointment.scheduledStart);
  return scheduledTime >= now && appointment.status !== "Completado" && appointment.status !== "Cancelado";
}

function getRangeFromAnchor(view: CalendarView, anchorDate: Date) {
  const start = new Date(anchorDate);
  const end = new Date(anchorDate);

  if (view === "day") {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  }

  if (view === "week") {
    const day = anchorDate.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    start.setDate(anchorDate.getDate() + diff);
    start.setHours(0, 0, 0, 0);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
  }

  if (view === "month") {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    end.setMonth(anchorDate.getMonth() + 1, 0);
    end.setHours(23, 59, 59, 999);
  }

  return { from: start.toISOString(), to: end.toISOString() };
}

function shiftAnchorDate(anchorDate: Date, view: CalendarView, direction: "prev" | "next") {
  const nextDate = new Date(anchorDate);
  const amount = direction === "next" ? 1 : -1;

  if (view === "day") {
    nextDate.setDate(nextDate.getDate() + amount);
  }

  if (view === "week") {
    nextDate.setDate(nextDate.getDate() + amount * 7);
  }

  if (view === "month") {
    nextDate.setMonth(nextDate.getMonth() + amount);
  }

  return nextDate;
}

function formatRangeLabel(view: CalendarView, anchorDate: Date) {
  if (view === "day") {
    return anchorDate.toLocaleDateString("es-DO", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  }

  if (view === "week") {
    const { from, to } = getRangeFromAnchor("week", anchorDate);
    const start = new Date(from);
    const end = new Date(to);
    return `${start.toLocaleDateString("es-DO", { day: "numeric", month: "short" })} - ${end.toLocaleDateString("es-DO", { day: "numeric", month: "short" })}`;
  }

  return anchorDate.toLocaleDateString("es-DO", {
    month: "long",
    year: "numeric",
  });
}

function isSameDate(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
}

export function HomeScreen() {
  const router = useRouter();
  const { me, isLoading: authLoading, logout, refreshMe } = useAuth();
  const [today] = useState(() => new Date());
  const [currentTimestamp] = useState(() => Date.now());
  const [view, setView] = useState<CalendarView>("day");
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [companyUsers, setCompanyUsers] = useState<CompanyUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [customerFormOpen, setCustomerFormOpen] = useState(false);
  const [technicianLocationsOpen, setTechnicianLocationsOpen] = useState(false);
  const [companyUserFormOpen, setCompanyUserFormOpen] = useState(false);
  const [passwordSheetOpen, setPasswordSheetOpen] = useState(false);
  const [customerSubmitting, setCustomerSubmitting] = useState(false);
  const [customerError, setCustomerError] = useState<string | null>(null);
  const [companyUserSubmitting, setCompanyUserSubmitting] = useState(false);
  const [companyUserError, setCompanyUserError] = useState<string | null>(null);
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const PAGE_SIZE = 5;
  const [currentPage, setCurrentPage] = useState(1);

  const range = useMemo(() => getRangeFromAnchor(view, anchorDate), [anchorDate, view]);
  const canManageAppointments = me?.effectiveRole === "Admin";
  const activeRole = me?.effectiveRole;
  const sortedAppointments = useMemo(
    () => [...appointments].sort((left, right) => getScheduledTimeValue(left.scheduledStart) - getScheduledTimeValue(right.scheduledStart)),
    [appointments],
  );
  const filteredAppointments = useMemo(
    () => (statusFilter === "all" ? sortedAppointments : sortedAppointments.filter((appointment) => appointment.status === statusFilter)),
    [sortedAppointments, statusFilter],
  );
  const rangeLabel = useMemo(() => formatRangeLabel(view, anchorDate), [anchorDate, view]);
  const totalPages = Math.max(1, Math.ceil(filteredAppointments.length / PAGE_SIZE));
  const paginatedAppointments = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return filteredAppointments.slice(startIndex, startIndex + PAGE_SIZE);
  }, [currentPage, filteredAppointments]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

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
        const requests: [Promise<Appointment[]>, Promise<Technician[]>, Promise<Customer[]>, Promise<CompanyUser[]>] = [
          getAppointments(range.from, range.to),
          canManageAppointments ? getTechnicians() : Promise.resolve([]),
          canManageAppointments ? getCustomers() : Promise.resolve([]),
          canManageAppointments ? getCompanyUsers() : Promise.resolve([]),
        ];

        const [appointmentsData, techniciansData, customersData, companyUsersData] = await Promise.all(requests);

        if (!active) return;

        setAppointments(appointmentsData);
        setTechnicians(techniciansData);
        setCustomers(customersData);
        setCompanyUsers(companyUsersData);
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
  }, [canManageAppointments, me, range.from, range.to, router]);

  async function loadAll() {
    const [appointmentsData, techniciansData, customersData, companyUsersData] = await Promise.all([
      getAppointments(range.from, range.to),
      canManageAppointments ? getTechnicians() : Promise.resolve([]),
      canManageAppointments ? getCustomers() : Promise.resolve([]),
      canManageAppointments ? getCompanyUsers() : Promise.resolve([]),
    ]);

    setAppointments(appointmentsData);
    setTechnicians(techniciansData);
    setCustomers(customersData);
    setCompanyUsers(companyUsersData);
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

  async function handleCreateCompanyUser(input: CompanyUserFormInput) {
    setCompanyUserSubmitting(true);
    setCompanyUserError(null);

    try {
      await createCompanyUser(input);
      await loadAll();
      setCompanyUserFormOpen(false);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }

      setCompanyUserError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo crear el usuario.");
    } finally {
      setCompanyUserSubmitting(false);
    }
  }

  async function handleResetCompanyUserPassword(userId: string, newPassword: string) {
    setCompanyUserSubmitting(true);
    setCompanyUserError(null);

    try {
      await resetCompanyUserPassword(userId, newPassword);
      await loadAll();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }

      setCompanyUserError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo resetear la clave.");
    } finally {
      setCompanyUserSubmitting(false);
    }
  }

  async function handleUpdateCompanyUser(userId: string, input: CompanyUserUpdateInput) {
    setCompanyUserSubmitting(true);
    setCompanyUserError(null);

    try {
      await updateCompanyUser(userId, input);
      await loadAll();
      setCompanyUserFormOpen(false);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }

      setCompanyUserError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo actualizar el usuario.");
    } finally {
      setCompanyUserSubmitting(false);
    }
  }

  async function handleSetCompanyUserStatus(userId: string, isActive: boolean) {
    setCompanyUserSubmitting(true);
    setCompanyUserError(null);

    try {
      await setCompanyUserStatus(userId, isActive);
      await loadAll();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }

      setCompanyUserError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo actualizar el usuario.");
    } finally {
      setCompanyUserSubmitting(false);
    }
  }

  async function handleChangePassword(input: { currentPassword: string; newPassword: string }) {
    setPasswordSubmitting(true);
    setPasswordError(null);

    try {
      await changeMyPassword(input);
      await refreshMe();
      setPasswordSheetOpen(false);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }

      setPasswordError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo cambiar la clave.");
    } finally {
      setPasswordSubmitting(false);
    }
  }

  const nextService = useMemo(() => {
    return sortedAppointments.find((appointment) => isUpcomingAppointment(appointment, currentTimestamp)) ?? sortedAppointments[0];
  }, [currentTimestamp, sortedAppointments]);
  const isCurrentRange = useMemo(() => isSameDate(anchorDate, today), [anchorDate, today]);

  if (authLoading || !me) {
    return <div className="app-surface min-h-screen"><div className="mx-auto max-w-md px-4 py-6"><div className="skeleton h-40 w-full rounded-[2rem]" /></div></div>;
  }

  return (
    <AppShell
      title={activeRole === "Admin" ? "Agenda operativa" : "Mi día"}
      subtitle={activeRole === "Admin" ? "Planifica, reasigna y controla conflictos." : "Revisa tus servicios y completa avances."}
      drawerContent={({ closeDrawer }) => (
        <AdminDrawer
          me={me}
          technicians={technicians}
          onOpenAppointmentForm={() => { setEditing(null); setFormOpen(true); setFormError(null); }}
          onOpenCustomerForm={() => { setCustomerFormOpen(true); setCustomerError(null); }}
          onOpenCompanyUserForm={() => { setCompanyUserFormOpen(true); setCompanyUserError(null); }}
          onOpenTechnicianLocations={() => setTechnicianLocationsOpen(true)}
          onChangePassword={() => { setPasswordSheetOpen(true); setPasswordError(null); }}
          onLogout={() => void handleLogout()}
          onNavigate={closeDrawer}
        />
      )}
    >

      <section className="as-card p-4">
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="as-eyebrow">Vista de agenda</p>
              <h2 className="mt-2 text-lg font-semibold text-slate-900">{view === "day" ? "Operación del día" : view === "week" ? "Semana operativa" : "Panorama mensual"}</h2>
              <p className="mt-1 text-sm text-slate-500">{rangeLabel}</p>
            </div>
            {isLoading && appointments.length > 0 ? <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">Actualizando…</span> : null}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="join">
              {(["day", "week", "month"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`btn join-item btn-sm ${view === value ? "btn-primary" : "btn-ghost"}`}
                    onClick={() => {
                      setView(value);
                      setCurrentPage(1);
                    }}
                >
                  {value === "day" ? "Hoy" : value === "week" ? "Semana" : "Mes"}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setAnchorDate((current) => shiftAnchorDate(current, view, "prev"));
                  setCurrentPage(1);
                }}
              >
                ←
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setAnchorDate(new Date());
                  setCurrentPage(1);
                }}
                disabled={isCurrentRange}
              >
                Hoy
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setAnchorDate((current) => shiftAnchorDate(current, view, "next"));
                  setCurrentPage(1);
                }}
              >
                →
              </button>
            </div>
          </div>
        </div>
      </section>

      {activeRole === "Technician" && nextService ? (
        <Link href={`/servicios/${nextService.id}`} className="as-card-strong block p-5 text-slate-900 transition hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="as-eyebrow text-primary">Próximo trabajo</p>
              <p className="mt-2 text-xl font-semibold text-slate-900">{nextService.customerName}</p>
              <p className="mt-1 text-sm text-slate-600">{nextService.address}</p>
            </div>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{formatAppointmentStatus(nextService.status)}</span>
          </div>
          <p className="mt-4 text-sm font-medium text-slate-700">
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

      <section className="as-card overflow-hidden">
        <div className="flex flex-col gap-4 p-4">
          <div>
            <p className="as-eyebrow">{activeRole === "Admin" ? "Agenda semanal" : "Trabajos asignados"}</p>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">{activeRole === "Admin" ? "Servicios del rango seleccionado" : "Servicios asignados"}</h2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex w-full items-center gap-2 sm:max-w-64">
              <span className="label-text text-sm font-medium text-slate-600">Estado</span>
              <select
                className="select select-bordered flex-1"
                value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value as StatusFilter);
                    setCurrentPage(1);
                  }}
                >
                <option value="all">Todos</option>
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {formatAppointmentStatus(status)}
                  </option>
                ))}
              </select>
            </label>
            {!isLoading && !error ? (
              <p className="text-sm font-medium text-slate-500">
                {filteredAppointments.length} {filteredAppointments.length === 1 ? "servicio" : "servicios"}
              </p>
            ) : null}
          </div>
        </div>

        <div className="border-t border-slate-200/80 bg-white/70 px-4 py-4">
          {error ? <div className="alert alert-error text-sm">{error}</div> : null}
          {isLoading ? <div className="skeleton h-36 w-full rounded-[1.75rem]" /> : null}

          {!isLoading && !error && filteredAppointments.length === 0 ? (
            <div className="rounded-[1.5rem] border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center text-sm text-slate-500">
              {statusFilter === "all" ? "No hay servicios para este rango." : "No hay servicios con ese estado en este rango."}
            </div>
          ) : null}

          {!isLoading && !error && filteredAppointments.length > 0 ? (
            <div className="divide-y-0">
              {paginatedAppointments.map((appointment, index) => (
                <ServiceCard
                  key={appointment.id}
                  appointment={appointment}
                  href={`/servicios/${appointment.id}`}
                  grouped
                  isLast={index === paginatedAppointments.length - 1}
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
              ))}
            </div>
          ) : null}

          {!isLoading && !error && filteredAppointments.length > PAGE_SIZE ? (
            <div className="flex items-center justify-between gap-3 pt-3">
              <button
                type="button"
                className="btn btn-ghost btn-sm flex-1"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              >
                Anterior
              </button>
              <p className="text-xs font-medium text-slate-500">
                Página {currentPage} de {totalPages}
              </p>
              <button
                type="button"
                className="btn btn-ghost btn-sm flex-1"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              >
                Siguiente
              </button>
            </div>
          ) : null}
        </div>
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
          key={customerFormOpen ? "customer-sheet-open" : "customer-sheet-closed"}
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

      {canManageAppointments ? (
        <CompanyUserFormSheet
          key={companyUserFormOpen ? "company-user-sheet-open" : "company-user-sheet-closed"}
          open={companyUserFormOpen}
          users={companyUsers}
          currentUserId={me.userId}
          currentUserIsPrimaryAdmin={me.isCompanyPrimaryAdmin}
          submitting={companyUserSubmitting}
          error={companyUserError}
          onClose={() => {
            setCompanyUserFormOpen(false);
            setCompanyUserError(null);
          }}
          onCreate={handleCreateCompanyUser}
          onUpdate={handleUpdateCompanyUser}
          onResetPassword={handleResetCompanyUserPassword}
          onSetUserStatus={handleSetCompanyUserStatus}
        />
      ) : null}

      <PasswordChangeSheet
        open={passwordSheetOpen}
        submitting={passwordSubmitting}
        error={passwordError}
        onClose={() => {
          setPasswordSheetOpen(false);
          setPasswordError(null);
        }}
        onSubmit={handleChangePassword}
      />

      {canManageAppointments ? (
        <TechnicianLocationsSheet
          open={technicianLocationsOpen}
          technicians={technicians}
          onClose={() => setTechnicianLocationsOpen(false)}
        />
      ) : null}
    </AppShell>
  );
}
