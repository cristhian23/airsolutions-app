"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";

interface AppShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AppShell({ title, subtitle, children }: AppShellProps) {
  const { me } = useAuth();
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? "Buenos días" : currentHour < 18 ? "Buenas tardes" : "Buenas noches";
  const displayName = me?.effectiveRole === "Technician" ? me.technicianName ?? me.username : me?.username;

  return (
    <div className="app-surface min-h-screen pb-24">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-4 py-6">
        <header className="mb-6 rounded-[2rem] border border-white/70 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <Image src="/brand/logo.png" alt="AirSolutions" width={220} height={64} className="h-14 w-auto shrink-0" priority />
              <div className="min-w-0">
                {displayName ? (
                  <p className="min-w-0 text-sm font-medium text-slate-700">
                    <span className="block truncate text-base font-semibold text-slate-900">{greeting}</span>
                    <span className="block truncate">{displayName}</span>
                  </p>
                ) : null}
                <div className="mt-1 min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
                  {subtitle ? <p className="truncate text-xs text-slate-500">{subtitle}</p> : null}
                </div>
              </div>
              <h1 className="sr-only">{title}</h1>
            </div>
            <Link href="/notificaciones" className="btn btn-circle btn-ghost btn-md shrink-0" aria-label="Ver notificaciones">
              🔔
            </Link>
          </div>
        </header>
        <main className="flex-1 space-y-4">{children}</main>
      </div>
    </div>
  );
}
