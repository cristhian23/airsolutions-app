"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { addAppointmentNote, changeAppointmentStatus, getAppointmentDetail, ApiError } from "@/lib/api";
import { formatServiceTypes, getAllowedNextStatuses } from "@/lib/appointment-utils";
import { buildGoogleMapsUrl } from "@/lib/location-utils";
import type { AppointmentDetail } from "@/lib/types";

export default function AppointmentDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { me, isLoading: authLoading } = useAuth();
  const [detail, setDetail] = useState<AppointmentDetail | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!authLoading && !me) {
      router.replace("/login");
      return;
    }

    if (!me) {
      return;
    }

    void getAppointmentDetail(params.id)
      .then((data) => {
        setDetail(data);
        setError(null);
      })
      .catch((caught) => {
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/login");
          return;
        }
        setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo cargar el detalle.");
      });
  }, [authLoading, me, params.id, router]);

  const nextStatuses = useMemo(() => {
    if (!detail) return [];
    return getAllowedNextStatuses(me?.effectiveRole ?? "Technician", detail.appointment.status);
  }, [detail, me?.effectiveRole]);

  const mapUrl = useMemo(() => {
    if (!detail || detail.appointment.latitude === null || detail.appointment.longitude === null) {
      return null;
    }

    return buildGoogleMapsUrl(detail.appointment.latitude, detail.appointment.longitude);
  }, [detail]);

  async function refresh() {
    const data = await getAppointmentDetail(params.id);
    setDetail(data);
  }

  async function handleStatusChange(status: (typeof nextStatuses)[number]) {
    try {
      setWorking(true);
      await changeAppointmentStatus(params.id, status);
      await refresh();
      setError(null);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }
      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo cambiar el estado.");
    } finally {
      setWorking(false);
    }
  }

  async function handleAddNote() {
    try {
      setWorking(true);
      await addAppointmentNote(params.id, note);
      setNote("");
      await refresh();
      setError(null);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }
      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo agregar la nota.");
    } finally {
      setWorking(false);
    }
  }

  if (authLoading || !me) {
    return <div className="app-surface min-h-screen"><div className="mx-auto max-w-md px-4 py-6"><div className="skeleton h-40 w-full rounded-[2rem]" /></div></div>;
  }

  return (
    <AppShell title="Detalle del servicio" subtitle={`Consulta y actualiza el trabajo ${params.id}.`}>
      {error ? <div className="alert alert-error text-sm">{error}</div> : null}

      {!detail ? <div className="skeleton h-40 w-full rounded-[1.75rem]" /> : null}

      {detail ? (
        <>
          <section className="rounded-[1.75rem] border border-white/70 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">{detail.appointment.customerName}</h2>
            <p className="mt-1 text-sm text-slate-500">{detail.appointment.address}</p>
            {mapUrl ? (
              <a href={mapUrl} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm mt-4 w-fit">
                🗺️ Abrir mapa
              </a>
            ) : null}
            <div className="mt-4 grid gap-2 text-sm text-slate-700">
              <p>Teléfono: {detail.appointment.customerPhone}</p>
              <p>Técnico: {detail.appointment.technicianName}</p>
              <p>Servicios: {formatServiceTypes(detail.appointment.serviceTypes)}</p>
              {detail.appointment.latitude !== null && detail.appointment.longitude !== null ? (
                <p>Coordenadas: {detail.appointment.latitude}, {detail.appointment.longitude}</p>
              ) : null}
              <p>Estado actual: {detail.appointment.status}</p>
            </div>
          </section>

          <section className="rounded-[1.75rem] border border-white/70 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold uppercase tracking-[0.25em] text-slate-500">Cambiar estado</h3>
            <div className="mt-4 grid gap-2">
              {nextStatuses.length === 0 ? <p className="text-sm text-slate-500">No hay transiciones disponibles para este rol.</p> : null}
              {nextStatuses.map((status) => (
                <button key={status} type="button" className="btn btn-primary btn-sm" disabled={working} onClick={() => void handleStatusChange(status)}>
                  Mover a {status}
                </button>
              ))}
              {me.effectiveRole === "Admin" && detail.appointment.status !== "Cancelado" ? (
                <button type="button" className="btn btn-outline btn-error btn-sm" disabled={working} onClick={() => void handleStatusChange("Cancelado") }>
                  Cancelar servicio
                </button>
              ) : null}
            </div>
          </section>

          <section className="rounded-[1.75rem] border border-white/70 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold uppercase tracking-[0.25em] text-slate-500">Notas</h3>
            <textarea className="textarea textarea-bordered mt-4 min-h-24 w-full" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Agrega una nota operativa" />
            <button type="button" className="btn btn-outline btn-sm mt-3" disabled={working} onClick={() => void handleAddNote()}>
              Guardar nota
            </button>

            <div className="mt-4 space-y-3">
              {detail.notes.map((item) => (
                <article key={item.id} className="rounded-2xl bg-slate-50 p-3 text-sm">
                  <p className="font-medium text-slate-800">{item.authorName} · {item.authorRole}</p>
                  <p className="mt-1 text-slate-600">{item.content}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-[1.75rem] border border-white/70 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold uppercase tracking-[0.25em] text-slate-500">Historial</h3>
            <div className="mt-4 space-y-3">
              {detail.events.map((event) => (
                <article key={event.id} className="rounded-2xl bg-slate-50 p-3 text-sm">
                  <p className="font-medium text-slate-800">{event.actorName} · {event.actorRole}</p>
                  <p className="mt-1 text-slate-600">{event.fromStatus} → {event.toStatus}</p>
                </article>
              ))}
            </div>
          </section>
        </>
      ) : null}

      <Link href="/" className="btn btn-ghost">
        Volver a la agenda
      </Link>
    </AppShell>
  );
}
