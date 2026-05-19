import Link from "next/link";
import type { ReactNode } from "react";

interface AppShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AppShell({ title, subtitle, children }: AppShellProps) {
  return (
    <div className="app-surface min-h-screen pb-24">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-4 py-6">
        <header className="mb-6 rounded-[2rem] border border-white/70 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">AirSolutions</p>
              <h1 className="mt-2 text-2xl font-bold text-slate-900">{title}</h1>
              <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
            </div>
            <Link href="/notificaciones" className="btn btn-circle btn-ghost btn-sm">
              🔔
            </Link>
          </div>
        </header>
        <main className="flex-1 space-y-4">{children}</main>
      </div>
    </div>
  );
}
