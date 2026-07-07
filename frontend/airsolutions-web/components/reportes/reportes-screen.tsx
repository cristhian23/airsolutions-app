"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AdminDrawer } from "@/components/admin-drawer";
import { AppShell } from "@/components/app-shell";
import { PasswordChangeSheet } from "@/components/password-change-sheet";
import { useAuth } from "@/components/auth-provider";
import { changeMyPassword, getAppointments, ApiError } from "@/lib/api";
import type { Appointment } from "@/lib/types";
import { DateRangePicker } from "@/components/reportes/date-range-picker";
import { KpiCards } from "@/components/reportes/kpi-cards";
import { StatusDistributionChart } from "@/components/reportes/status-distribution-chart";
import { ServicesOverTimeChart } from "@/components/reportes/services-over-time-chart";
import { TechnicianChart } from "@/components/reportes/technician-chart";
import { ExcelExport } from "@/components/reportes/excel-export";

function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function todayString(): string {
  return toLocalDateString(new Date());
}

function monthStartString(): string {
  const date = new Date();
  date.setDate(1);
  return toLocalDateString(date);
}

function toStartOfDayIso(value: string): string {
  return new Date(`${value}T00:00:00`).toISOString();
}

function toEndOfDayIso(value: string): string {
  return new Date(`${value}T23:59:59.999`).toISOString();
}

export function ReportesScreen() {
  const router = useRouter();
  const { me, isLoading: authLoading, logout, refreshMe } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [passwordSheetOpen, setPasswordSheetOpen] = useState(false);
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Date range state
  const [from, setFrom] = useState(() => monthStartString());
  const [to, setTo] = useState(() => todayString());

  const loadAppointments = useCallback(
    async (fromVal: string, toVal: string) => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await getAppointments(toStartOfDayIso(fromVal), toEndOfDayIso(toVal));
        setAppointments(data);
      } catch (caught) {
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/login");
          return;
        }
        setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudieron cargar los datos.");
      } finally {
        setIsLoading(false);
      }
    },
    [router],
  );

  // Auth guard
  useEffect(() => {
    if (!authLoading && !me) {
      router.replace("/login");
    }
  }, [authLoading, me, router]);

  useEffect(() => {
    if (!authLoading && me && me.effectiveRole !== "Admin") {
      router.replace("/");
    }
  }, [authLoading, me, router]);

  // Load on mount (first time auth resolves)
  const initialLoadDone = useRef(false);
  useEffect(() => {
    if (initialLoadDone.current || !me || me.effectiveRole !== "Admin") return;
    initialLoadDone.current = true;
    void loadAppointments(from, to);
  }, [me, from, to, loadAppointments]);

  function handleRangeChange(newFrom: string, newTo: string) {
    setFrom(newFrom);
    setTo(newTo);
    void loadAppointments(newFrom, newTo);
  }

  function handleRefresh() {
    void loadAppointments(from, to);
  }

  async function handleLogout() {
    await logout();
    router.replace("/login");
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

  if (authLoading || !me || me.effectiveRole !== "Admin") {
    return (
      <div className="app-surface min-h-screen">
        <div className="mx-auto max-w-md px-4 py-6">
          <div className="skeleton h-40 w-full rounded-[2rem]" />
        </div>
      </div>
    );
  }

  return (
    <AppShell
      title="Reportes"
      subtitle="Panorama operativo y métricas de servicio."
      drawerContent={({ closeDrawer }) => (
        <AdminDrawer
          me={me}
          technicians={[]}
          onOpenAppointmentForm={() => {
            closeDrawer();
            router.push("/");
          }}
          onOpenCustomerForm={() => {
            closeDrawer();
            router.push("/");
          }}
          onOpenCompanyUserForm={() => {
            closeDrawer();
            router.push("/");
          }}
          onOpenTechnicianLocations={() => {
            closeDrawer();
            router.push("/");
          }}
          onChangePassword={() => {
            closeDrawer();
            setPasswordSheetOpen(true);
            setPasswordError(null);
          }}
          onLogout={() => void handleLogout()}
          onNavigate={closeDrawer}
        />
      )}
    >
      {/* Date Range Controls */}
      <section className="as-card p-4">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <p className="as-eyebrow">Rango de fechas</p>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleRefresh} disabled={isLoading}>
              Actualizar
            </button>
          </div>
          <DateRangePicker key={`${from}-${to}`} from={from} to={to} submitting={isLoading} onChange={handleRangeChange} />
          {isLoading ? <span className="text-xs font-medium text-primary">Cargando datos…</span> : null}
        </div>
      </section>

      {/* KPI Cards */}
      <section className="as-card p-4">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="as-eyebrow">Resumen</p>
            <ExcelExport appointments={appointments} from={from} to={to} />
          </div>
          {error ? (
            <div className="alert alert-error text-sm">{error}</div>
          ) : isLoading ? (
            <div className="grid grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton h-24 w-full rounded-[1.5rem]" />
              ))}
            </div>
          ) : (
            <KpiCards appointments={appointments} />
          )}
        </div>
      </section>

      {/* Status Distribution */}
      <section className="as-card p-4">
        <div className="flex flex-col gap-3">
          <p className="as-eyebrow">Distribución</p>
          <h3 className="text-base font-semibold text-slate-900">Servicios por estado</h3>
          {isLoading ? (
            <div className="skeleton h-48 w-full rounded-[1.5rem]" />
          ) : (
            <StatusDistributionChart appointments={appointments} />
          )}
        </div>
      </section>

      {/* Services Over Time */}
      <section className="as-card p-4">
        <div className="flex flex-col gap-3">
          <p className="as-eyebrow">Tendencia</p>
          <h3 className="text-base font-semibold text-slate-900">Servicios en el tiempo</h3>
          {isLoading ? (
            <div className="skeleton h-56 w-full rounded-[1.5rem]" />
          ) : (
            <ServicesOverTimeChart appointments={appointments} />
          )}
        </div>
      </section>

      {/* By Technician */}
      <section className="as-card p-4">
        <div className="flex flex-col gap-3">
          <p className="as-eyebrow">Carga laboral</p>
          <h3 className="text-base font-semibold text-slate-900">Servicios por técnico</h3>
          {isLoading ? (
            <div className="skeleton h-56 w-full rounded-[1.5rem]" />
          ) : (
            <TechnicianChart appointments={appointments} />
          )}
        </div>
      </section>

      {/* Back link */}
      <Link href="/" className="btn btn-ghost w-full sm:w-fit">
        Volver a la agenda
      </Link>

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
    </AppShell>
  );
}
