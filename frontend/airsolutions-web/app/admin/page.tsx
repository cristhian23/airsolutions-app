"use client";

import { useEffect, useMemo, useState } from "react";
import { ApiError, createPlatformCompany, deletePlatformCompanyLogo, getPlatformAdminMe, getPlatformCompanies, getPlatformCompanyAdmins, loginPlatformAdmin, logoutPlatformAdmin, setPlatformCompanyAdminStatus, setPlatformCompanyStatus, updatePlatformCompany, uploadPlatformCompanyLogo } from "@/lib/api";
import { DEFAULT_PRIMARY_COLOR, DEFAULT_SECONDARY_COLOR, getBrandingFromCompany, normalizeHexColor } from "@/lib/company-branding";
import type { PlatformAdminMe, PlatformCompany, PlatformCompanyAdmin, PlatformCompanyFormInput, PlatformCompanyUpdateInput } from "@/lib/types";

const emptyForm: PlatformCompanyFormInput = {
  companyName: "",
  companySlug: "",
  isActive: true,
  adminUsername: "",
  adminPassword: "",
};

const emptyEditForm: PlatformCompanyUpdateInput = {
  companyName: "",
  companySlug: "",
  primaryColor: "",
  secondaryColor: "",
};

export default function PlatformAdminPage() {
  const [me, setMe] = useState<PlatformAdminMe | null>(null);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [companies, setCompanies] = useState<PlatformCompany[]>([]);
  const [companyAdmins, setCompanyAdmins] = useState<Record<string, PlatformCompanyAdmin[]>>({});
  const [form, setForm] = useState<PlatformCompanyFormInput>(emptyForm);
  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<PlatformCompanyUpdateInput>(emptyEditForm);
  const [editLogoFile, setEditLogoFile] = useState<File | null>(null);
  const [removeLogoAfterSave, setRemoveLogoAfterSave] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editingCompany = useMemo(
    () => companies.find((company) => company.companyId === editingCompanyId) ?? null,
    [companies, editingCompanyId],
  );

  const editLogoPreviewUrl = useMemo(() => {
    if (editLogoFile) {
      return URL.createObjectURL(editLogoFile);
    }

    if (removeLogoAfterSave) {
      return null;
    }

    return editingCompany?.logoUrl ?? null;
  }, [editLogoFile, editingCompany?.logoUrl, removeLogoAfterSave]);

  useEffect(() => {
    return () => {
      if (editLogoFile) {
        URL.revokeObjectURL(editLogoPreviewUrl ?? "");
      }
    };
  }, [editLogoFile, editLogoPreviewUrl]);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const adminMe = await getPlatformAdminMe();
        const platformCompanies = await getPlatformCompanies();
        const adminEntries = await Promise.all(
          platformCompanies.map(async (company) => [company.companyId, await getPlatformCompanyAdmins(company.companyId)] as const),
        );

        if (!active) {
          return;
        }

        setMe(adminMe);
        setCompanies(platformCompanies);
        setCompanyAdmins(Object.fromEntries(adminEntries));
      } catch (caught) {
        if (!active) {
          return;
        }

        if (caught instanceof ApiError && caught.status === 401) {
          setMe(null);
          setCompanies([]);
        } else {
          setError(caught instanceof Error ? caught.message : "No se pudo cargar la administración de plataforma.");
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, []);

  async function reloadCompanies() {
    const platformCompanies = await getPlatformCompanies();
    const adminEntries = await Promise.all(
      platformCompanies.map(async (company) => [company.companyId, await getPlatformCompanyAdmins(company.companyId)] as const),
    );

    setCompanies(platformCompanies);
    setCompanyAdmins(Object.fromEntries(adminEntries));
  }

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const adminMe = await loginPlatformAdmin(loginUsername.trim(), loginPassword);
      setMe(adminMe);
      await reloadCompanies();
    } catch (caught) {
      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo iniciar sesión.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await logoutPlatformAdmin();
    setMe(null);
    setCompanies([]);
  }

  async function handleCreateCompany(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await createPlatformCompany(form);
      setForm(emptyForm);
      await reloadCompanies();
    } catch (caught) {
      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo crear la empresa.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(company: PlatformCompany) {
    setSubmitting(true);
    setError(null);

    try {
      await setPlatformCompanyStatus(company.companyId, !company.isActive);
      await reloadCompanies();
    } catch (caught) {
      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo actualizar el estado de la empresa.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleAdminStatus(companyId: string, admin: PlatformCompanyAdmin) {
    setSubmitting(true);
    setError(null);

    try {
      await setPlatformCompanyAdminStatus(companyId, admin.userId, !admin.isActive);
      await reloadCompanies();
    } catch (caught) {
      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo actualizar el admin.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateCompany(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingCompanyId) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await updatePlatformCompany(editingCompanyId, editForm);
      if (editLogoFile) {
        await uploadPlatformCompanyLogo(editingCompanyId, editLogoFile);
      } else if (removeLogoAfterSave) {
        await deletePlatformCompanyLogo(editingCompanyId);
      }

      setEditingCompanyId(null);
      setEditForm(emptyEditForm);
      setEditLogoFile(null);
      setRemoveLogoAfterSave(false);
      await reloadCompanies();
    } catch (caught) {
      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : "No se pudo actualizar la empresa.");
    } finally {
      setSubmitting(false);
    }
  }

  function startEditingCompany(company: PlatformCompany) {
    setEditingCompanyId(company.companyId);
    setEditForm({
      companyName: company.name,
      companySlug: company.slug,
      primaryColor: company.primaryColor ?? "",
      secondaryColor: company.secondaryColor ?? "",
    });
    setEditLogoFile(null);
    setRemoveLogoAfterSave(false);
    setError(null);
  }

  function stopEditingCompany() {
    setEditingCompanyId(null);
    setEditForm(emptyEditForm);
    setEditLogoFile(null);
    setRemoveLogoAfterSave(false);
  }

  if (isLoading) {
    return <div className="app-surface min-h-screen"><div className="mx-auto max-w-5xl px-4 py-6"><div className="skeleton h-56 w-full rounded-[2rem]" /></div></div>;
  }

  if (!me) {
    return (
      <div className="app-surface min-h-screen">
        <div className="mx-auto flex min-h-screen w-full max-w-md items-center px-4 py-10">
          <section className="w-full rounded-[2rem] border border-white/70 bg-white/95 p-6 shadow-xl backdrop-blur">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">AirSolutions Platform</p>
            <h1 className="mt-3 text-3xl font-bold text-slate-900">/admin</h1>
            <p className="mt-2 text-sm text-slate-500">Acceso solo para el dueño de la plataforma.</p>

            <form className="mt-6 space-y-4" onSubmit={(event) => void handleLogin(event)}>
              <label className="form-control w-full">
                <span className="label-text mb-1 text-sm font-medium text-slate-600">Usuario</span>
                <input className="input input-bordered w-full" value={loginUsername} onChange={(event) => setLoginUsername(event.target.value)} placeholder="platform-owner" />
              </label>

              <label className="form-control w-full">
                <span className="label-text mb-1 text-sm font-medium text-slate-600">Clave</span>
                <input type="password" className="input input-bordered w-full" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} placeholder="Tu clave" />
              </label>

              {error ? <div className="alert alert-error text-sm">{error}</div> : null}

              <button type="submit" className="btn btn-primary w-full" disabled={submitting || !loginUsername.trim() || !loginPassword}>
                {submitting ? "Entrando..." : "Entrar a /admin"}
              </button>
            </form>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="app-surface min-h-screen">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6">
        <section className="as-card p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="as-eyebrow">Plataforma</p>
              <h1 className="mt-2 text-2xl font-semibold text-slate-900">Administración de companies</h1>
              <p className="mt-1 text-sm text-slate-500">Sesión owner activa como {me.username}.</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void handleLogout()}>
              Salir
            </button>
          </div>
        </section>

        {error ? <div className="alert alert-error text-sm">{error}</div> : null}

        <section className="as-card p-4">
          <div className="mb-4">
            <p className="as-eyebrow">Nueva company</p>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">Crear empresa y primer admin</h2>
          </div>

          <form className="grid gap-3" onSubmit={(event) => void handleCreateCompany(event)}>
            <input className="input input-bordered w-full" value={form.companyName} onChange={(event) => setForm((current) => ({ ...current, companyName: event.target.value }))} placeholder="Nombre de la empresa" />
            <input className="input input-bordered w-full" value={form.companySlug} onChange={(event) => setForm((current) => ({ ...current, companySlug: event.target.value }))} placeholder="company-slug" />
            <input className="input input-bordered w-full" value={form.adminUsername} onChange={(event) => setForm((current) => ({ ...current, adminUsername: event.target.value }))} placeholder="Usuario del primer admin" />
            <input type="password" className="input input-bordered w-full" value={form.adminPassword} onChange={(event) => setForm((current) => ({ ...current, adminPassword: event.target.value }))} placeholder="Clave inicial del primer admin" />
            <label className="label cursor-pointer justify-start gap-3">
              <input type="checkbox" className="checkbox checkbox-primary" checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} />
              <span className="label-text">Crear activa</span>
            </label>
            <button type="submit" className="btn btn-primary" disabled={submitting || !form.companyName.trim() || !form.companySlug.trim() || !form.adminUsername.trim() || !form.adminPassword.trim()}>
              {submitting ? "Guardando..." : "Crear company"}
            </button>
          </form>
        </section>

        <section className="as-card p-4">
          <div className="mb-4">
            <p className="as-eyebrow">Companies</p>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">Estado actual</h2>
          </div>

          <div className="grid gap-3">
            {companies.map((company) => (
              <div key={company.companyId} className="rounded-[1.5rem] border border-slate-200 bg-white px-4 py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div
                      className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[1.35rem] border border-slate-200 bg-white"
                      style={{ boxShadow: `inset 0 0 0 1px ${getBrandingFromCompany(company).primaryColor}22` }}
                    >
                      {company.logoUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={company.logoUrl} alt={`Logo de ${company.name}`} className="h-10 w-10 object-contain" />
                      ) : (
                        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Sin logo</span>
                      )}
                    </div>
                    <div>
                      <p className="text-base font-semibold text-slate-900">{company.name}</p>
                      <p className="text-sm text-slate-500">{company.slug} · primer admin: {company.firstAdminUsername ?? "sin admin"}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
                          <span className="h-3 w-3 rounded-full border border-white/80" style={{ backgroundColor: getBrandingFromCompany(company).primaryColor }} />
                          Primario {company.primaryColor ?? "default"}
                        </span>
                        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
                          <span className="h-3 w-3 rounded-full border border-white/80" style={{ backgroundColor: getBrandingFromCompany(company).secondaryColor }} />
                          Secundario {company.secondaryColor ?? "default"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`badge ${company.isActive ? "badge-success" : "badge-ghost"}`}>{company.isActive ? "Activa" : "Inactiva"}</span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={submitting}
                      onClick={() => startEditingCompany(company)}
                    >
                      Editar
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" disabled={submitting} onClick={() => void handleToggleStatus(company)}>
                      {company.isActive ? "Desactivar" : "Activar"}
                    </button>
                  </div>
                </div>

                {editingCompanyId === company.companyId ? (
                  <form className="mt-4 grid gap-3 rounded-2xl border border-primary/15 bg-primary/5 p-4" onSubmit={(event) => void handleUpdateCompany(event)}>
                    <p className="text-sm font-semibold text-slate-800">Editar empresa</p>
                    <input
                      className="input input-bordered w-full"
                      value={editForm.companyName}
                      onChange={(event) => setEditForm((current) => ({ ...current, companyName: event.target.value }))}
                      placeholder="Nombre de la empresa"
                    />
                    <input
                      className="input input-bordered w-full"
                      value={editForm.companySlug}
                      onChange={(event) => setEditForm((current) => ({ ...current, companySlug: event.target.value }))}
                      placeholder="company-slug"
                    />
                    <div className="grid gap-3 md:grid-cols-2">
                      <label className="grid gap-2">
                        <span className="text-sm font-medium text-slate-700">Color primario</span>
                        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2">
                          <input
                            type="color"
                            className="h-10 w-12 cursor-pointer rounded border-0 bg-transparent p-0"
                            value={normalizeHexColor(editForm.primaryColor) ?? DEFAULT_PRIMARY_COLOR}
                            onChange={(event) => setEditForm((current) => ({ ...current, primaryColor: event.target.value }))}
                          />
                          <input
                            className="input input-ghost h-auto min-h-0 flex-1 px-0"
                            value={editForm.primaryColor}
                            onChange={(event) => setEditForm((current) => ({ ...current, primaryColor: event.target.value }))}
                            placeholder={DEFAULT_PRIMARY_COLOR}
                          />
                          <button type="button" className="btn btn-ghost btn-xs" onClick={() => setEditForm((current) => ({ ...current, primaryColor: "" }))}>
                            Default
                          </button>
                        </div>
                      </label>
                      <label className="grid gap-2">
                        <span className="text-sm font-medium text-slate-700">Color secundario</span>
                        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2">
                          <input
                            type="color"
                            className="h-10 w-12 cursor-pointer rounded border-0 bg-transparent p-0"
                            value={normalizeHexColor(editForm.secondaryColor) ?? DEFAULT_SECONDARY_COLOR}
                            onChange={(event) => setEditForm((current) => ({ ...current, secondaryColor: event.target.value }))}
                          />
                          <input
                            className="input input-ghost h-auto min-h-0 flex-1 px-0"
                            value={editForm.secondaryColor}
                            onChange={(event) => setEditForm((current) => ({ ...current, secondaryColor: event.target.value }))}
                            placeholder={DEFAULT_SECONDARY_COLOR}
                          />
                          <button type="button" className="btn btn-ghost btn-xs" onClick={() => setEditForm((current) => ({ ...current, secondaryColor: "" }))}>
                            Default
                          </button>
                        </div>
                      </label>
                    </div>
                    <div className="rounded-[1.5rem] border border-slate-200 bg-white p-4">
                      <div className="flex flex-col gap-4 md:flex-row md:items-center">
                        <div
                          className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[1.5rem] border border-slate-200 bg-slate-50"
                          style={{ boxShadow: `inset 0 0 0 1px ${(normalizeHexColor(editForm.primaryColor) ?? DEFAULT_PRIMARY_COLOR)}22` }}
                        >
                          {editLogoPreviewUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={editLogoPreviewUrl} alt={`Preview logo ${company.name}`} className="h-16 w-16 object-contain" />
                          ) : (
                            <span className="px-3 text-center text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Sin logo</span>
                          )}
                        </div>
                        <div className="flex-1 space-y-3">
                          <div>
                            <p className="text-sm font-medium text-slate-700">Logo de la empresa</p>
                            <p className="text-xs text-slate-500">Acepta PNG, JPG o WebP hasta 2 MB. Se guarda en Supabase por compañía.</p>
                          </div>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="file-input file-input-bordered w-full"
                            onChange={(event) => {
                              const selectedFile = event.target.files?.[0] ?? null;
                              setEditLogoFile(selectedFile);
                              setRemoveLogoAfterSave(false);
                            }}
                          />
                          <div className="flex flex-wrap gap-2">
                            {company.logoUrl ? (
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => {
                                setEditLogoFile(null);
                                setRemoveLogoAfterSave(true);
                              }}>
                                Quitar logo
                              </button>
                            ) : null}
                            {removeLogoAfterSave ? <span className="badge badge-warning badge-sm">Se quitará al guardar</span> : null}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <button
                        type="submit"
                        className="btn btn-primary btn-sm"
                        disabled={
                          submitting
                          || !editForm.companyName.trim()
                          || !editForm.companySlug.trim()
                          || (editForm.primaryColor.trim().length > 0 && !normalizeHexColor(editForm.primaryColor))
                          || (editForm.secondaryColor.trim().length > 0 && !normalizeHexColor(editForm.secondaryColor))
                        }
                      >
                        {submitting ? "Guardando..." : "Guardar cambios"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => stopEditingCompany()}
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                ) : null}

                <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/80 p-3">
                  <p className="text-sm font-semibold text-slate-700">Admins de la company</p>
                  <div className="mt-3 space-y-2">
                    {(companyAdmins[company.companyId] ?? []).map((admin) => (
                      <div key={admin.userId} className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{admin.username}</p>
                          <div className="mt-1 flex flex-wrap gap-2">
                            <span className={`badge badge-sm ${admin.isActive ? "badge-success" : "badge-ghost"}`}>{admin.isActive ? "Activo" : "Inactivo"}</span>
                            {admin.isCompanyPrimaryAdmin ? <span className="badge badge-primary badge-sm">Principal</span> : null}
                          </div>
                        </div>
                        <button type="button" className="btn btn-outline btn-sm" disabled={submitting} onClick={() => void handleToggleAdminStatus(company.companyId, admin)}>
                          {admin.isActive ? "Desactivar admin" : "Activar admin"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
