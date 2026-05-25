"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { AppShell } from "@/components/app-shell";
import { getNotifications, markNotificationRead, ApiError } from "@/lib/api";
import type { NotificationItem } from "@/lib/types";

export default function NotificationsPage() {
  const router = useRouter();
  const { me, isLoading: authLoading } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !me) {
      router.replace("/login");
      return;
    }

    if (!me) {
      return;
    }

    void getNotifications()
      .then((items) => {
        setNotifications(items);
        setError(null);
      })
      .catch((caught) => {
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/login");
          return;
        }
        setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudieron cargar las notificaciones.");
      });
  }, [authLoading, me, router]);

  async function handleMarkRead(id: string) {
    try {
      await markNotificationRead(id);
      setNotifications((current) => current.map((item) => (item.id === id ? { ...item, isRead: true } : item)));
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }
      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo actualizar la notificación.");
    }
  }

  async function handleNotificationOpen(notification: NotificationItem) {
    if (!notification.appointmentId) {
      return;
    }

    try {
      if (!notification.isRead) {
        await markNotificationRead(notification.id);
        setNotifications((current) => current.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item)));
      }

      setError(null);
      router.push(`/servicios/${notification.appointmentId}`);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/login");
        return;
      }

      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo actualizar la notificación.");
    }
  }

  if (authLoading || !me) {
    return <div className="app-surface min-h-screen"><div className="mx-auto max-w-md px-4 py-6"><div className="skeleton h-40 w-full rounded-[2rem]" /></div></div>;
  }

  return (
    <AppShell title="Notificaciones" subtitle="Actividad operativa lista para evolucionar a push móvil.">
      <section className="space-y-3">
        {error ? <div className="alert alert-error text-sm">{error}</div> : null}

        {!error && notifications.length === 0 ? (
          <div className="rounded-[1.75rem] border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No hay notificaciones para esta sesión.
          </div>
        ) : null}

        {notifications.map((notification) => (
          <article key={notification.id} className="relative rounded-[1.75rem] border border-white/70 bg-white p-4 shadow-sm transition hover:shadow-md">
            {notification.appointmentId ? (
              <button
                type="button"
                className="absolute inset-0 z-10 rounded-[1.75rem]"
                aria-label={`Abrir servicio relacionado a la notificación ${notification.title}`}
                onClick={() => void handleNotificationOpen(notification)}
              />
            ) : null}
            <div className="flex items-start justify-between gap-3">
              <div className="relative z-20">
                <p className="text-sm font-semibold text-slate-900">{notification.title}</p>
                <p className="mt-1 text-sm text-slate-600">{notification.message}</p>
              </div>
              <span className={`relative z-20 badge ${notification.isRead ? "badge-ghost" : "badge-primary badge-soft"}`}>
                {notification.isRead ? "Leída" : "Nueva"}
              </span>
            </div>
            {!notification.isRead ? (
              <button
                type="button"
                className="relative z-20 btn btn-ghost btn-sm mt-3"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  void handleMarkRead(notification.id);
                }}
              >
                Marcar como leída
              </button>
            ) : null}
          </article>
        ))}
      </section>

      <Link href="/" className="btn btn-ghost w-full sm:w-fit">
        Volver a la agenda
      </Link>
    </AppShell>
  );
}
