"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";

interface AppShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  drawerContent?: ReactNode | ((controls: { closeDrawer: () => void }) => ReactNode);
}

export function AppShell({ title, subtitle: _subtitle, children, drawerContent }: AppShellProps) {
  const { me } = useAuth();
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? "Buenos días" : currentHour < 18 ? "Buenas tardes" : "Buenas noches";
  const displayName = me?.effectiveRole === "Technician" ? me.technicianName ?? me.username : me?.username;
  const logoUrl = me?.companyLogoUrl ?? "/brand/logo.png";
  const logoAlt = me?.companyName ? `Logo de ${me.companyName}` : "Logo de la empresa";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [drawerOpen, closeDrawer]);

  return (
    <div className="app-surface min-h-screen pb-24">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-4 py-6">
        <header className="mb-6 rounded-[2rem] border border-white/70 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              {drawerContent ? (
                <button
                  ref={triggerRef}
                  type="button"
                  className="btn btn-circle btn-ghost btn-md shrink-0"
                  aria-label="Abrir menú"
                  onClick={() => setDrawerOpen(true)}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <title>Abrir menú</title>
                    <path d="M3 6h18" />
                    <path d="M3 12h18" />
                    <path d="M3 18h18" />
                  </svg>
                </button>
              ) : null}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoUrl} alt={logoAlt} className="h-14 w-auto max-w-[10.5rem] shrink-0 object-contain" />
              <div className="min-w-0">
                {displayName ? (
                  <p className="min-w-0 text-sm font-medium text-slate-700">
                    <span className="block truncate text-base font-semibold text-slate-900">{greeting}</span>
                    <span className="block truncate">{displayName}</span>
                  </p>
                ) : null}
                <div className="mt-1 min-w-0">
                  {me?.companyName ? <p className="truncate text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-primary">{me.companyName}</p> : null}
                  <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
                </div>
              </div>
              <h1 className="sr-only">{title}</h1>
            </div>
            <div className="flex items-center gap-1">
              <Link href="/notificaciones" className="btn btn-circle btn-ghost btn-md shrink-0" aria-label="Ver notificaciones">
                🔔
              </Link>
            </div>
          </div>
        </header>
        <main className="flex-1 space-y-4">{children}</main>
      </div>

      {/* Lateral drawer overlay */}
      {drawerContent ? (
        <div
          className={`fixed inset-0 z-50 transition-opacity duration-300 ${drawerOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"}`}
          aria-hidden={!drawerOpen}
        >
          {/* Backdrop */}
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/35 backdrop-blur-sm cursor-default"
            onClick={closeDrawer}
            aria-label="Cerrar menú"
            tabIndex={-1}
          />

          {/* Drawer panel */}
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menú de navegación"
            className={`absolute left-0 top-0 flex h-full w-[calc(100%-2.5rem)] max-w-sm flex-col bg-white shadow-2xl transition-transform duration-300 ease-out will-change-transform sm:w-80 ${drawerOpen ? "translate-x-0" : "-translate-x-full"}`}
            style={{ borderRight: "1px solid rgba(203, 213, 225, 0.6)", borderRadius: "0 1.5rem 1.5rem 0" }}
          >
            {/* Drawer header */}
            <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
              <span className="as-eyebrow">Menú</span>
              <button
                type="button"
                className="btn btn-circle btn-ghost btn-sm"
                onClick={closeDrawer}
                aria-label="Cerrar menú"
              >
                ✕
              </button>
            </div>

            {/* Drawer content */}
              <div className="flex-1 overflow-y-auto px-5 py-5">
                {typeof drawerContent === "function" ? drawerContent({ closeDrawer }) : drawerContent}
              </div>
            </div>
          </div>
      ) : null}
    </div>
  );
}
