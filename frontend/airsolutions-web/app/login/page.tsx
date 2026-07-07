"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { ApiError } from "@/lib/api";

const lastCompanySlugStorageKey = "airsolutions:last-company-slug";

export default function LoginPage() {
  const router = useRouter();
  const { me, isLoading, login } = useAuth();
  const [companySlug, setCompanySlug] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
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
    <div className="app-surface min-h-screen">
      <div className="mx-auto flex min-h-screen w-full max-w-md items-center px-4 py-10">
        <section className="w-full rounded-[2rem] border border-white/70 bg-white/95 p-6 shadow-xl backdrop-blur">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">AirSolutions</p>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">Iniciar sesión</h1>
          <p className="mt-2 text-sm text-slate-500">Accede a tu agenda y mantén sincronizado el trabajo técnico desde tu teléfono.</p>

          <form className="mt-6 space-y-4" onSubmit={(event) => void handleSubmit(event)}>
            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Empresa</span>
              <input className="input input-bordered w-full" value={companySlug} onChange={(event) => setCompanySlug(event.target.value)} placeholder="tu-empresa" autoCapitalize="none" autoCorrect="off" />
              <span className="label-text mt-1 text-xs text-slate-500">Usaremos aquí el último slug exitoso que hayas usado en este dispositivo.</span>
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Usuario</span>
              <input className="input input-bordered w-full" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="user o tecnico" />
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-sm font-medium text-slate-600">Clave</span>
              <input type="password" className="input input-bordered w-full" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Tu clave" />
            </label>

            {error ? <div className="alert alert-error text-sm">{error}</div> : null}

            <button type="submit" className="btn btn-primary w-full" disabled={submitting || !companySlug.trim() || !username.trim() || !password}>
              {submitting ? "Entrando..." : "Entrar"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
