"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { ApiError } from "@/lib/api";

const lastCompanySlugStorageKey = "ruteo:last-company-slug";
const decorativeDots = [
  "0-0",
  "0-1",
  "0-2",
  "0-3",
  "0-4",
  "0-5",
  "1-0",
  "1-1",
  "1-2",
  "1-3",
  "1-4",
  "1-5",
  "2-0",
  "2-1",
  "2-2",
  "2-3",
  "2-4",
  "2-5",
  "3-0",
  "3-1",
  "3-2",
  "3-3",
  "3-4",
  "3-5",
];

function BuildingIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5 text-slate-400">
      <path d="M4 20h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M7 20V6.75C7 5.78 7.78 5 8.75 5h6.5C16.22 5 17 5.78 17 6.75V20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 9.5h1.5M12.5 9.5H14M10 12.5h1.5M12.5 12.5H14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5 text-slate-400">
      <path d="M12 12a3.75 3.75 0 1 0 0-7.5A3.75 3.75 0 0 0 12 12Z" stroke="currentColor" strokeWidth="1.8" />
      <path d="M5 19.25c0-3.1 3.13-5 7-5s7 1.9 7 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function LockIcon({ className = "h-5 w-5 text-slate-400" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
      <rect x="5.5" y="10.25" width="13" height="9.25" rx="2.25" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8.75 10.25V8.75a3.25 3.25 0 1 1 6.5 0v1.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5 text-slate-500">
      <path d="M2.75 12s3.3-5.25 9.25-5.25S21.25 12 21.25 12s-3.3 5.25-9.25 5.25S2.75 12 2.75 12Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.75" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5 text-slate-500">
      <path d="M3.5 3.5 20.5 20.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M10.68 6.9A10.97 10.97 0 0 1 12 6.75c5.95 0 9.25 5.25 9.25 5.25a16.8 16.8 0 0 1-3.06 3.44" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.9 14.9A3.89 3.89 0 0 1 9.1 9.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.65 17.34C4.17 15.75 2.75 13.5 2.75 12c0 0 3.3-5.25 9.25-5.25.44 0 .87.03 1.28.08" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { me, isLoading, login } = useAuth();
  const [companySlug, setCompanySlug] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && me) {
      router.replace("/");
    }
  }, [isLoading, me, router]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const savedSlug = window.localStorage.getItem(lastCompanySlugStorageKey)?.trim() ?? "";
    if (!savedSlug) {
      return;
    }

    const timer = window.setTimeout(() => {
      setCompanySlug(savedSlug);
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const authMe = await login(companySlug.trim(), username.trim(), password);

      if (typeof window !== "undefined") {
        window.localStorage.setItem(lastCompanySlugStorageKey, authMe.companySlug);
      }

      router.replace("/");
    } catch (caught) {
      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo iniciar sesión.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="app-surface relative isolate min-h-screen overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -left-14 -top-14 h-56 w-56 rounded-full border border-slate-200/80" />
        <div className="absolute left-16 top-16 h-5 w-5 rounded-full border-[6px] border-slate-200/85 bg-white/70 shadow-sm" />
        <div className="absolute -right-12 top-8 h-72 w-72 rounded-full border border-sky-100/80" />
        <div className="absolute -bottom-16 right-0 h-52 w-52 rounded-full border border-slate-200/80" />
        <div className="absolute bottom-12 left-8 grid grid-cols-6 gap-3 opacity-70">
          {decorativeDots.map((dotKey) => (
            <span key={dotKey} className="h-1.5 w-1.5 rounded-full bg-secondary/70" />
          ))}
        </div>
      </div>

      <div className="mx-auto flex min-h-screen w-full max-w-3xl items-center px-4 py-8 sm:px-6 sm:py-10">
        <section className="relative w-full overflow-hidden rounded-[2.25rem] border border-white/80 bg-white/95 px-6 py-8 shadow-[0_30px_80px_rgba(8,33,61,0.12)] backdrop-blur sm:px-10 sm:py-10">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-sky-50/60 to-transparent" aria-hidden="true" />

          <div className="relative mx-auto max-w-md">
            <Image src="/brand/logo-complete.png" alt="Ruteo" width={420} height={128} preload className="h-auto w-full max-w-[18rem] sm:max-w-[20rem]" />

            <p className="mt-8 text-sm font-bold uppercase tracking-[0.24em] text-[#1b61d6] sm:text-base">Bienvenido</p>
            <h1 className="mt-3 text-[2.6rem] font-bold leading-[0.95] tracking-[-0.04em] text-primary text-balance sm:text-[3.35rem]">Iniciar sesión</h1>
            <p className="mt-4 max-w-[26rem] text-base leading-8 text-slate-600 sm:text-[1.05rem]">Accede a tu agenda y gestiona tus servicios desde tu teléfono.</p>

            <form className="mt-9 space-y-5" onSubmit={(event) => void handleSubmit(event)}>
              <label className="block">
                <span className="mb-2 block text-[1.05rem] font-semibold text-slate-900">Empresa</span>
                <span className="flex min-h-16 items-center gap-3 rounded-[1.15rem] border border-slate-300 bg-white px-4 shadow-[0_8px_24px_rgba(15,23,42,0.04)] transition-shadow duration-200 focus-within:shadow-[0_12px_28px_rgba(8,33,61,0.1)]">
                  <BuildingIcon />
                  <input
                    type="text"
                    name="companySlug"
                    autoComplete="organization"
                    className="h-full flex-1 border-0 bg-transparent px-0 text-[1.05rem] text-slate-900 outline-none placeholder:text-slate-400"
                    value={companySlug}
                    onChange={(event) => setCompanySlug(event.target.value)}
                    placeholder="tu-empresa"
                    autoCapitalize="none"
                    autoCorrect="off"
                  />
                </span>
                <span className="mt-2 block text-sm leading-6 text-slate-500">Usaremos la última empresa utilizada en este dispositivo.</span>
              </label>

              <label className="block">
                <span className="mb-2 block text-[1.05rem] font-semibold text-slate-900">Usuario</span>
                <span className="flex min-h-16 items-center gap-3 rounded-[1.15rem] border border-slate-300 bg-white px-4 shadow-[0_8px_24px_rgba(15,23,42,0.04)] transition-shadow duration-200 focus-within:shadow-[0_12px_28px_rgba(8,33,61,0.1)]">
                  <UserIcon />
                  <input type="text" name="username" autoComplete="username" className="h-full flex-1 border-0 bg-transparent px-0 text-[1.05rem] text-slate-900 outline-none placeholder:text-slate-400" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Correo o nombre de usuario" autoCapitalize="none" autoCorrect="off" />
                </span>
              </label>

              <label className="block">
                <span className="mb-2 block text-[1.05rem] font-semibold text-slate-900">Contraseña</span>
                <span className="flex min-h-16 items-center gap-3 rounded-[1.15rem] border border-slate-300 bg-white px-4 shadow-[0_8px_24px_rgba(15,23,42,0.04)] transition-shadow duration-200 focus-within:shadow-[0_12px_28px_rgba(8,33,61,0.1)]">
                  <LockIcon />
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    className="h-full flex-1 border-0 bg-transparent px-0 text-[1.05rem] text-slate-900 outline-none placeholder:text-slate-400"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Tu contraseña"
                  />
                  <button
                    type="button"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition-colors duration-200 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    aria-pressed={showPassword}
                  >
                    <EyeIcon open={showPassword} />
                  </button>
                </span>
              </label>

              {error ? <div className="rounded-[1.15rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

              <button
                type="submit"
                className="inline-flex min-h-16 w-full items-center justify-center gap-3 rounded-[1.15rem] bg-primary px-6 text-xl font-semibold text-white shadow-[0_18px_40px_rgba(8,33,61,0.22)] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#061a31] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-slate-400 disabled:shadow-none"
                disabled={submitting || !companySlug.trim() || !username.trim() || !password}
              >
                <LockIcon className="h-5 w-5 text-white" />
                <span>{submitting ? "Iniciando sesión..." : "Iniciar sesión"}</span>
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
