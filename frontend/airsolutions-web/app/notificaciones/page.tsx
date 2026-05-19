"use client";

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
          <article key={notification.id} className="rounded-[1.75rem] border border-white/70 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">{notification.title}</p>
                <p className="mt-1 text-sm text-slate-600">{notification.message}</p>
              </div>
              <span className={`badge ${notification.isRead ? "badge-ghost" : "badge-primary badge-soft"}`}>
                {notification.isRead ? "Leída" : "Nueva"}
              </span>
            </div>
            {!notification.isRead ? (
              <button type="button" className="btn btn-ghost btn-sm mt-3" onClick={() => void handleMarkRead(notification.id)}>
                Marcar como leída
              </button>
            ) : null}
          </article>
        ))}
      </section>
    </AppShell>
  );
}
