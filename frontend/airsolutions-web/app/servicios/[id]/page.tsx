"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { AppointmentCompletionSheet } from "@/components/appointment-completion-sheet";
import { AppointmentEvidenceGallerySheet } from "@/components/appointment-evidence-gallery-sheet";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { addAppointmentNote, changeAppointmentStatus, deleteAppointment, deleteAppointmentEvidence, getAppointmentDetail, getAppointmentEvidences, uploadAppointmentEvidence, ApiError } from "@/lib/api";
import { formatAppointmentStatus, formatServiceTypes, getAllowedNextStatuses } from "@/lib/appointment-utils";
import { buildTelUrl, buildWhatsAppUrl } from "@/lib/contact-utils";
import { compressEvidenceFiles } from "@/lib/image-utils";
import { buildGoogleMapsUrl, parseMapLink } from "@/lib/location-utils";
import { getCurrentTechnicianLocation } from "@/lib/technician-location";
import type { AppointmentCompletionDraft, AppointmentDetail, AppointmentEvidenceGallery, AppointmentEvidenceSummary, AppointmentStatus, CompletionWithoutSignatureReason, EvidencePhase } from "@/lib/types";

function parseEventDate(value: string) {
  return new Date(Number(value) || value);
}

function formatEventTime(value: string) {
  return parseEventDate(value).toLocaleTimeString("es-DO", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatElapsedDuration(newerTimestamp: string, olderTimestamp: string) {
  const elapsedMs = Math.max(0, parseEventDate(newerTimestamp).getTime() - parseEventDate(olderTimestamp).getTime());
  const totalMinutes = Math.floor(elapsedMs / 60000);

  if (totalMinutes < 1) {
    return "menos de 1 min";
  }

  if (totalMinutes < 60) {
    return `${totalMinutes} minuto${totalMinutes === 1 ? "" : "s"}`;
  }

  const totalHours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;

  if (totalHours < 24) {
    if (remainingMinutes === 0) {
      return `${totalHours} hora${totalHours === 1 ? "" : "s"}`;
    }

    return `${totalHours} h ${remainingMinutes} min`;
  }

  const totalDays = Math.floor(totalHours / 24);
  const remainingHours = totalHours % 24;

  if (remainingHours === 0) {
    return `${totalDays} día${totalDays === 1 ? "" : "s"}`;
  }

  return `${totalDays} día${totalDays === 1 ? "" : "s"} ${remainingHours} h`;
}

function getEvidenceRequirementMessage(status: AppointmentStatus, summary: AppointmentEvidenceSummary) {
  if (status === "Trabajando" && summary.startCount < summary.minimumRequiredFilesPerPhase) {
    return "Necesitas al menos una foto de inicio para pasar a Trabajando.";
  }

  if (status === "Completado") {
    const missingStart = summary.startCount < summary.minimumRequiredFilesPerPhase;
    const missingCompleted = summary.completedCount < summary.minimumRequiredFilesPerPhase;

    if (missingStart && missingCompleted) {
      return "Necesitas una foto de inicio y una foto final antes de completar el servicio.";
    }

    if (missingStart) {
      return "Necesitas al menos una foto de inicio antes de completar el servicio.";
    }

    if (missingCompleted) {
      return "Necesitas al menos una foto final para completar el servicio.";
    }
  }

  return null;
}

function formatNoSignatureReason(reason: CompletionWithoutSignatureReason) {
  switch (reason) {
    case "ClienteNoPresente":
      return "Cliente no estaba presente";
    case "RecibioOtraPersona":
      return "Recibió otra persona";
    case "ClienteNoQuisoFirmar":
      return "Cliente no quiso firmar";
    case "CierreCoordinadoPorTelefono":
      return "Cierre coordinado por teléfono";
    case "Otro":
      return "Otro";
  }
}

export default function AppointmentDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { me, isLoading: authLoading } = useAuth();
  const [detail, setDetail] = useState<AppointmentDetail | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [completionSheetOpen, setCompletionSheetOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [deletingEvidenceId, setDeletingEvidenceId] = useState<string | null>(null);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [gallery, setGallery] = useState<AppointmentEvidenceGallery | null>(null);
  const startEvidenceGalleryInputRef = useRef<HTMLInputElement>(null);
  const startEvidenceCameraInputRef = useRef<HTMLInputElement>(null);
  const completedEvidenceGalleryInputRef = useRef<HTMLInputElement>(null);
  const completedEvidenceCameraInputRef = useRef<HTMLInputElement>(null);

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
    if (!detail) {
      return null;
    }

    const directMapLink = parseMapLink(detail.appointment.mapLink ?? "");

    if (directMapLink) {
      return directMapLink;
    }

    if (detail.appointment.latitude === null || detail.appointment.longitude === null) {
      return null;
    }

    return buildGoogleMapsUrl(detail.appointment.latitude, detail.appointment.longitude);
  }, [detail]);

  const serviceSchedule = useMemo(() => {
    if (!detail) {
      return null;
    }

    const scheduledStart = new Date(Number(detail.appointment.scheduledStart) || detail.appointment.scheduledStart);

    return {
      date: scheduledStart.toLocaleDateString("es-DO", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      time: scheduledStart.toLocaleTimeString("es-DO", {
        hour: "numeric",
        minute: "2-digit",
      }),
    };
  }, [detail]);

  const contactActions = useMemo(() => {
    if (!detail) {
      return { telUrl: null, whatsappUrl: null };
    }

    return {
      telUrl: buildTelUrl(detail.appointment.customerPhone),
      whatsappUrl: buildWhatsAppUrl(detail.appointment.customerPhone),
    };
  }, [detail]);
  const statusEvents = useMemo(() => {
    if (!detail) {
      return [];
    }

    return [...detail.events].sort((left, right) => parseEventDate(right.changedAt).getTime() - parseEventDate(left.changedAt).getTime());
  }, [detail]);
  const recommendedStatus = nextStatuses[0] ?? null;
  const evidenceSummary = detail?.evidenceSummary ?? null;
  const totalEvidenceCount = evidenceSummary ? evidenceSummary.startCount + evidenceSummary.completedCount : 0;
  const remainingStartSlots = evidenceSummary ? Math.max(0, evidenceSummary.maxFilesPerPhase - evidenceSummary.startCount) : 0;
  const remainingCompletedSlots = evidenceSummary ? Math.max(0, evidenceSummary.maxFilesPerPhase - evidenceSummary.completedCount) : 0;
  const recommendedStatusBlockMessage = recommendedStatus && evidenceSummary
    ? getEvidenceRequirementMessage(recommendedStatus, evidenceSummary)
    : null;

  async function refresh() {
    const data = await getAppointmentDetail(params.id);
    setDetail(data);
  }

  async function refreshGalleryIfOpen() {
    if (!galleryOpen) {
      return;
    }

    const data = await getAppointmentEvidences(params.id);
    setGallery(data);
  }

  async function applyStatusChange(status: (typeof nextStatuses)[number], completion?: AppointmentCompletionDraft) {
    try {
      setWorking(true);
      const technicianLocation = status === "EnCamino" && me?.actualRole === "Technician"
        ? await getCurrentTechnicianLocation()
        : null;

      await changeAppointmentStatus(params.id, status, {
        technicianLocation,
        completion: completion ?? null,
      });
      await refresh();
      setError(null);
      if (status === "Completado") {
        setCompletionSheetOpen(false);
      }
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

  async function handleStatusChange(status: (typeof nextStatuses)[number]) {
    if (status === "Completado") {
      setError(null);
      setCompletionSheetOpen(true);
      return;
    }

    await applyStatusChange(status);
  }

  async function handleCompletionSubmit(completion: AppointmentCompletionDraft) {
    await applyStatusChange("Completado", completion);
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

  async function handleDeleteAppointment() {
    if (!detail) {
      return;
    }

    const confirmed = window.confirm(`¿Eliminar el servicio de ${detail.appointment.customerName}? Esta acción no se puede deshacer.`);
    if (!confirmed) {
      return;
    }

    try {
      setWorking(true);
      await deleteAppointment(params.id);
      router.replace("/");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }
      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo eliminar el servicio.");
    } finally {
      setWorking(false);
    }
  }

  async function handleOpenGallery() {
    try {
      setGalleryOpen(true);
      setGalleryLoading(true);
      setGalleryError(null);
      const data = await getAppointmentEvidences(params.id);
      setGallery(data);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }

      setGalleryError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudieron cargar las imágenes adjuntas.");
    } finally {
      setGalleryLoading(false);
    }
  }

  async function handleDeleteEvidence(evidenceId: string) {
    if (!detail) {
      return;
    }

    const confirmed = window.confirm("¿Borrar esta imagen? Se eliminará del servicio y del almacenamiento.");
    if (!confirmed) {
      return;
    }

    try {
      setDeletingEvidenceId(evidenceId);
      setGalleryError(null);
      setError(null);
      await deleteAppointmentEvidence(params.id, evidenceId);
      await refresh();
      const refreshedGallery = await getAppointmentEvidences(params.id);
      setGallery(refreshedGallery);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }

      const message = caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo borrar la evidencia.";
      setGalleryError(message);
      setError(message);
    } finally {
      setDeletingEvidenceId(null);
    }
  }

  async function handleEvidenceSelection(phase: EvidencePhase, files: File[]) {
    if (!detail || files.length === 0) {
      return;
    }

    const remainingSlots = phase === "start" ? remainingStartSlots : remainingCompletedSlots;
    if (remainingSlots <= 0) {
      setError(`Ya alcanzaste el máximo de ${detail.evidenceSummary.maxFilesPerPhase} imágenes para esta fase.`);
      return;
    }

    if (files.length > remainingSlots) {
      setError(`Solo puedes subir ${remainingSlots} imagen${remainingSlots === 1 ? "" : "es"} más en esta fase.`);
      return;
    }

    try {
      setWorking(true);
      setError(null);
      const compressedFiles = await compressEvidenceFiles(files);
      await uploadAppointmentEvidence(params.id, phase, compressedFiles);
      await refresh();
      await refreshGalleryIfOpen();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }

      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudieron subir las evidencias.");
    } finally {
      setWorking(false);
    }
  }

  function openEvidencePicker(input: HTMLInputElement | null) {
    input?.click();
  }

  if (authLoading || !me) {
    return <div className="app-surface min-h-screen"><div className="mx-auto max-w-md px-4 py-6"><div className="skeleton h-40 w-full rounded-[2rem]" /></div></div>;
  }

  return (
    <AppShell title="Detalle del servicio" subtitle="">
      <Link href="/" className="btn btn-ghost mb-2 min-h-11 w-fit gap-2 rounded-full border border-slate-200 bg-white/80 px-3 text-slate-700 shadow-sm backdrop-blur hover:border-slate-300 hover:bg-white">
        <Image src="/actions/atras.png" alt="Volver" width={18} height={18} className="h-[18px] w-[18px] object-contain" />
        <span>Volver a la agenda</span>
      </Link>

      {error ? <div className="alert alert-error text-sm">{error}</div> : null}

      {!detail ? <div className="skeleton h-40 w-full rounded-[1.75rem]" /> : null}

      {detail ? (
        <>
          <section className="as-card-strong p-5 text-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="as-eyebrow text-primary">Detalle del servicio</p>
                <h2 className="mt-2 text-xl font-semibold text-slate-900">{detail.appointment.customerName}</h2>
                <p className="mt-1 text-sm text-slate-600">{detail.appointment.address}</p>
              </div>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary shadow-sm">{formatAppointmentStatus(detail.appointment.status)}</span>
            </div>

            <div className="mt-4 grid gap-3 text-sm text-slate-700">
              <div className="as-panel grid gap-3 px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="as-eyebrow">Programado</p>
                    {serviceSchedule ? <p className="mt-1 font-semibold text-slate-900">{serviceSchedule.date} · {serviceSchedule.time}</p> : null}
                  </div>
                  {mapUrl ? (
                    <a href={mapUrl} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm min-h-11 w-full sm:w-auto sm:min-w-40">
                      🗺️ Abrir mapa
                    </a>
                  ) : null}
                </div>
                <div className="grid gap-2 text-sm text-slate-700">
                  <p><span className="font-semibold text-slate-900">Técnico:</span> {detail.appointment.technicianName}</p>
                  <p><span className="font-semibold text-slate-900">Servicios:</span> {formatServiceTypes(detail.appointment.serviceTypes)}</p>
                </div>
              </div>

              <div className="as-panel p-4">
                <div className="flex flex-col gap-3">
                  <div className="text-center sm:text-left">
                    <p className="as-eyebrow">Contacto del cliente</p>
                    <p className="mt-2 text-base font-semibold text-slate-900">{detail.appointment.customerPhone}</p>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {contactActions.whatsappUrl ? (
                      <a
                        href={contactActions.whatsappUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline btn-sm min-h-11 w-full justify-center"
                        aria-label={`Abrir WhatsApp con ${detail.appointment.customerName}`}
                      >
                        <Image src="/actions/ws-icono.png" alt="" width={18} height={18} aria-hidden="true" className="h-[18px] w-[18px]" />
                        WhatsApp
                      </a>
                    ) : null}
                    {contactActions.telUrl ? (
                      <a
                        href={contactActions.telUrl}
                        className="btn btn-outline btn-sm min-h-11 w-full justify-center"
                        aria-label={`Llamar a ${detail.appointment.customerName}`}
                      >
                        <Image src="/actions/call-icono.png" alt="" width={18} height={18} aria-hidden="true" className="h-[18px] w-[18px]" />
                        Llamar
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="as-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="as-eyebrow">Evidencias</p>
                <h3 className="mt-2 text-lg font-semibold text-slate-900">Fotos del servicio</h3>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{totalEvidenceCount} adjunta{totalEvidenceCount === 1 ? "" : "s"}</span>
            </div>

            <div className="mt-4 grid gap-3">
              <div className="as-panel px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="as-eyebrow">Inicio del trabajo</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{detail.evidenceSummary.startCount} de {detail.evidenceSummary.maxFilesPerPhase} fotos subidas</p>
                  </div>
                  {detail.evidenceSummary.canUploadStart ? (
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-44">
                      <button type="button" className="btn btn-primary btn-sm min-h-11 w-full" disabled={working || remainingStartSlots === 0} onClick={() => openEvidencePicker(startEvidenceCameraInputRef.current)}>
                        {working ? "Procesando…" : remainingStartSlots > 0 ? "Tomar foto de inicio" : "Límite alcanzado"}
                      </button>
                      <button type="button" className="btn btn-outline btn-sm min-h-11 w-full" disabled={working || remainingStartSlots === 0} onClick={() => openEvidencePicker(startEvidenceGalleryInputRef.current)}>
                        {working ? "Procesando…" : remainingStartSlots > 0 ? `Elegir de galería${remainingStartSlots > 1 ? "" : ""}` : "Límite alcanzado"}
                      </button>
                    </div>
                  ) : null}
                </div>
                {!detail.evidenceSummary.canUploadStart ? <p className="mt-3 text-sm text-slate-500">Las fotos de inicio se habilitan cuando el servicio está En Camino y aún se permite una carga adicional mientras está Trabajando.</p> : null}
              </div>

              <div className="as-panel px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="as-eyebrow">Finalización</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{detail.evidenceSummary.completedCount} de {detail.evidenceSummary.maxFilesPerPhase} fotos subidas</p>
                  </div>
                  {detail.evidenceSummary.canUploadCompleted ? (
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-44">
                      <button type="button" className="btn btn-primary btn-sm min-h-11 w-full" disabled={working || remainingCompletedSlots === 0} onClick={() => openEvidencePicker(completedEvidenceCameraInputRef.current)}>
                        {working ? "Procesando…" : remainingCompletedSlots > 0 ? "Tomar foto final" : "Límite alcanzado"}
                      </button>
                      <button type="button" className="btn btn-outline btn-sm min-h-11 w-full" disabled={working || remainingCompletedSlots === 0} onClick={() => openEvidencePicker(completedEvidenceGalleryInputRef.current)}>
                        {working ? "Procesando…" : remainingCompletedSlots > 0 ? "Elegir de galería" : "Límite alcanzado"}
                      </button>
                    </div>
                  ) : null}
                </div>
                {!detail.evidenceSummary.canUploadCompleted ? <p className="mt-3 text-sm text-slate-500">Las fotos finales se habilitan cuando el servicio entra en Trabajando.</p> : null}
              </div>

              <button type="button" className="btn btn-outline btn-sm min-h-11 w-full" disabled={working || totalEvidenceCount === 0} onClick={() => void handleOpenGallery()}>
                {totalEvidenceCount === 0 ? "Todavía no hay imágenes adjuntas" : `Ver imágenes adjuntas (${totalEvidenceCount})`}
              </button>
            </div>

            <input
              ref={startEvidenceGalleryInputRef}
              type="file"
              accept="image/*,.heic,.heif"
              multiple
              hidden
              onChange={(event) => {
                const files = event.currentTarget.files ? Array.from(event.currentTarget.files) : [];
                event.currentTarget.value = "";
                void handleEvidenceSelection("start", files);
              }}
            />
            <input
              ref={startEvidenceCameraInputRef}
              type="file"
              accept="image/*,.heic,.heif"
              capture="environment"
              hidden
              onChange={(event) => {
                const files = event.currentTarget.files ? Array.from(event.currentTarget.files) : [];
                event.currentTarget.value = "";
                void handleEvidenceSelection("start", files);
              }}
            />
            <input
              ref={completedEvidenceGalleryInputRef}
              type="file"
              accept="image/*,.heic,.heif"
              multiple
              hidden
              onChange={(event) => {
                const files = event.currentTarget.files ? Array.from(event.currentTarget.files) : [];
                event.currentTarget.value = "";
                void handleEvidenceSelection("completed", files);
              }}
            />
            <input
              ref={completedEvidenceCameraInputRef}
              type="file"
              accept="image/*,.heic,.heif"
              capture="environment"
              hidden
              onChange={(event) => {
                const files = event.currentTarget.files ? Array.from(event.currentTarget.files) : [];
                event.currentTarget.value = "";
                void handleEvidenceSelection("completed", files);
              }}
            />
          </section>

          <section className="as-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="as-eyebrow">Progreso del servicio</p>
                <h3 className="mt-2 text-lg font-semibold text-slate-900">Cambiar estado</h3>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{formatAppointmentStatus(detail.appointment.status)}</span>
            </div>
            <div className="mt-4 grid gap-2">
              {nextStatuses.length === 0 ? <p className="text-sm text-slate-500">No hay transiciones disponibles para este rol.</p> : null}
              {nextStatuses.map((status) => {
                const blockMessage = getEvidenceRequirementMessage(status, detail.evidenceSummary);

                return (
                  <button
                    key={status}
                    type="button"
                    className={`btn btn-sm min-h-11 w-full ${recommendedStatus === status ? "btn-primary" : "btn-outline"}`}
                    disabled={working || Boolean(blockMessage)}
                    onClick={() => void handleStatusChange(status)}
                  >
                    {blockMessage
                      ? "Sube las fotos requeridas para continuar"
                      : recommendedStatus === status
                        ? `Siguiente paso: ${formatAppointmentStatus(status)}`
                        : `Mover a ${formatAppointmentStatus(status)}`}
                  </button>
                );
              })}
            </div>

            {me.effectiveRole === "Admin" ? (
              <div className="as-panel mt-4 px-4 py-4">
                <p className="as-eyebrow text-rose-600">Acciones admin</p>
                <div className="mt-3 grid gap-2">
                  {detail.appointment.status !== "Cancelado" ? (
                    <button type="button" className="btn btn-outline btn-error btn-sm min-h-11" disabled={working} onClick={() => void handleStatusChange("Cancelado") }>
                      Cancelar servicio
                    </button>
                  ) : null}
                  {detail.appointment.status !== "Completado" && detail.appointment.status !== "Cancelado" ? (
                    <button type="button" className="btn btn-error btn-sm min-h-11" disabled={working} onClick={() => void handleDeleteAppointment()}>
                      Eliminar servicio
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>

          {detail.completion ? (
            <section className="as-card p-5">
              <p className="as-eyebrow">Cierre del servicio</p>
              <h3 className="mt-2 text-lg font-semibold text-slate-900">Recepción confirmada</h3>
              <div className="mt-4 grid gap-3">
                <div className="as-panel px-4 py-4 text-sm">
                  <p className="font-semibold text-slate-900">{detail.completion.receiverName}</p>
                  <p className="mt-1 text-slate-600">
                    {detail.completion.receiverRelationship} · {new Date(Number(detail.completion.capturedAt) || detail.completion.capturedAt).toLocaleString("es-DO", {
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </div>

                {detail.completion.signatureDataUrl ? (
                  <div className="as-panel px-4 py-4">
                    <p className="text-sm font-semibold text-slate-900">Firma del cliente</p>
                    <div className="mt-3 overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={detail.completion.signatureDataUrl} alt="Firma del cliente" className="h-44 w-full object-contain p-3" />
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[1.5rem] border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900">
                    <p className="font-semibold">Sin firma</p>
                    {detail.completion.withoutSignatureReason ? <p className="mt-1">{formatNoSignatureReason(detail.completion.withoutSignatureReason)}</p> : null}
                    {detail.completion.withoutSignatureDetail ? <p className="mt-1 text-amber-800">{detail.completion.withoutSignatureDetail}</p> : null}
                  </div>
                )}
              </div>
            </section>
          ) : null}

          <section className="as-card p-5">
            <p className="as-eyebrow">Seguimiento</p>
            <h3 className="mt-2 text-lg font-semibold text-slate-900">Notas operativas</h3>
            <textarea className="textarea textarea-bordered mt-4 min-h-24 w-full" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Agrega una nota operativa" />
            <button type="button" className="btn btn-outline btn-sm mt-3 min-h-11" disabled={working} onClick={() => void handleAddNote()}>
              Guardar nota
            </button>

            <div className="mt-4 space-y-3">
              {detail.notes.map((item) => (
                <article key={item.id} className="as-panel p-3 text-sm">
                  <p className="font-medium text-slate-800">{item.authorName} · {item.authorRole}</p>
                  <p className="mt-1 text-slate-600">{item.content}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="as-card p-5">
            <p className="as-eyebrow">Trazabilidad</p>
            <h3 className="mt-2 text-lg font-semibold text-slate-900">Historial del servicio</h3>
            <div className="mt-4 space-y-3">
              {statusEvents.length === 0 ? <p className="text-sm text-slate-500">Todavía no hay movimientos de estado registrados.</p> : null}
              {statusEvents.map((event, index) => {
                const olderEvent = statusEvents[index + 1] ?? null;
                const elapsedLabel = olderEvent ? formatElapsedDuration(event.changedAt, olderEvent.changedAt) : null;

                return (
                  <article key={event.id} className="as-panel p-3 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="font-medium text-slate-800">{event.actorName} · {event.actorRole}</p>
                      <p className="text-xs font-semibold text-slate-500">
                        {formatEventTime(event.changedAt)}
                        {elapsedLabel ? <span> · {elapsedLabel}</span> : null}
                      </p>
                    </div>
                    <p className="mt-1 text-slate-600">{formatAppointmentStatus(event.fromStatus)} → {formatAppointmentStatus(event.toStatus)}</p>
                  </article>
                );
              })}
            </div>
          </section>

          {me.effectiveRole === "Technician" && recommendedStatus ? (
            <div className="sticky bottom-4 z-10 pt-1">
              <div className="as-card-strong p-3">
                <button type="button" className="btn btn-primary btn-sm min-h-12 w-full" disabled={working || Boolean(recommendedStatusBlockMessage)} onClick={() => void handleStatusChange(recommendedStatus)}>
                  {working ? "Actualizando…" : recommendedStatusBlockMessage ? "Sube las fotos requeridas para continuar" : `Siguiente paso: ${formatAppointmentStatus(recommendedStatus)}`}
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      <Link href="/" className="btn btn-ghost min-h-11">
        Volver a la agenda
      </Link>

      <AppointmentEvidenceGallerySheet
        open={galleryOpen}
        loading={galleryLoading}
        deletingEvidenceId={deletingEvidenceId}
        error={galleryError}
        gallery={gallery}
        onClose={() => {
          setGalleryOpen(false);
          setGalleryError(null);
        }}
        onDeleteEvidence={(evidence) => handleDeleteEvidence(evidence.id)}
      />

      <AppointmentCompletionSheet
        open={completionSheetOpen && Boolean(detail)}
        customerName={detail?.appointment.customerName ?? "este cliente"}
        submitting={working}
        error={error}
        initialValue={detail?.completion ?? null}
        onClose={() => {
          if (working) {
            return;
          }

          setCompletionSheetOpen(false);
        }}
        onSubmit={handleCompletionSubmit}
      />
    </AppShell>
  );
}
