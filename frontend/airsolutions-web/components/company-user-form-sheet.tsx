"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CompanyUser, CompanyUserFormInput, CompanyUserUpdateInput, UserRole } from "@/lib/types";

interface CompanyUserFormSheetProps {
  open: boolean;
  users: CompanyUser[];
  currentUserId: string;
  currentUserIsPrimaryAdmin: boolean;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onCreate: (input: CompanyUserFormInput) => Promise<void>;
  onUpdate: (userId: string, input: CompanyUserUpdateInput) => Promise<void>;
  onResetPassword: (userId: string, newPassword: string) => Promise<void>;
  onSetUserStatus: (userId: string, isActive: boolean) => Promise<void>;
}

const emptyForm: CompanyUserFormInput = {
  role: "Technician",
  username: "",
  password: "",
  technicianName: "",
  technicianPhone: "",
};

function toFormInput(user: CompanyUser): CompanyUserFormInput {
  return {
    role: user.role,
    username: user.username,
    password: "",
    technicianName: user.technicianName ?? "",
    technicianPhone: user.technicianPhone ?? "",
  };
}

export function CompanyUserFormSheet({
  open,
  users,
  currentUserId,
  currentUserIsPrimaryAdmin,
  submitting,
  error,
  onClose,
  onCreate,
  onUpdate,
  onResetPassword,
  onSetUserStatus,
}: CompanyUserFormSheetProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [activeTab, setActiveTab] = useState<"users" | "form">("users");
  const [form, setForm] = useState<CompanyUserFormInput>(emptyForm);
  const [search, setSearch] = useState("");
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [menuUserId, setMenuUserId] = useState<string | null>(null);
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");

  const editingUser = useMemo(() => users.find((user) => user.userId === editingUserId) ?? null, [editingUserId, users]);
  const resetUser = useMemo(() => users.find((user) => user.userId === resetUserId) ?? null, [resetUserId, users]);
  const isEditing = editingUser !== null;
  const effectiveRole = isEditing ? editingUser.role : form.role;
  const isTechnician = effectiveRole === "Technician";
  const canCreateAdmins = currentUserIsPrimaryAdmin;
  const filteredUsers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    if (!normalizedSearch) {
      return users;
    }

    return users.filter((user) => {
      const usernameMatch = user.username.toLowerCase().includes(normalizedSearch);
      const technicianNameMatch = (user.technicianName ?? "").toLowerCase().includes(normalizedSearch);
      return usernameMatch || technicianNameMatch;
    });
  }, [search, users]);
  const isSubmitDisabled = useMemo(() => {
    if (submitting || !form.username.trim()) {
      return true;
    }

    if (!isEditing && !form.password.trim()) {
      return true;
    }

    if (isTechnician && (!form.technicianName.trim() || !form.technicianPhone.trim())) {
      return true;
    }

    return false;
  }, [form.password, form.technicianName, form.technicianPhone, form.username, isEditing, isTechnician, submitting]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }

      event.preventDefault();

      if (resetUserId) {
        setResetUserId(null);
        setResetPassword("");
        return;
      }

      if (menuUserId) {
        setMenuUserId(null);
        return;
      }

      onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [menuUserId, onClose, open, resetUserId]);

  if (!open) {
    return null;
  }

  function canManageUser(user: CompanyUser) {
    if (user.userId === currentUserId) {
      return false;
    }

    if (user.role === "Technician") {
      return true;
    }

    return currentUserIsPrimaryAdmin && !user.isCompanyPrimaryAdmin;
  }

  function resetToCreateMode() {
    setEditingUserId(null);
    setForm(emptyForm);
    setActiveTab("form");
    setMenuUserId(null);
  }

  function handleEditUser(user: CompanyUser) {
    setEditingUserId(user.userId);
    setForm(toFormInput(user));
    setActiveTab("form");
    setMenuUserId(null);
  }

  async function handleSubmit() {
    if (editingUser) {
      await onUpdate(editingUser.userId, {
        username: form.username,
        technicianName: form.technicianName,
        technicianPhone: form.technicianPhone,
      });
    } else {
      await onCreate(form);
    }

    setEditingUserId(null);
    setForm(emptyForm);
    setActiveTab("users");
    setMenuUserId(null);
  }

  async function handleResetPassword() {
    if (!resetUser || !resetPassword.trim()) {
      return;
    }

    await onResetPassword(resetUser.userId, resetPassword.trim());
    setResetUserId(null);
    setResetPassword("");
    setMenuUserId(null);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/35 px-3 pb-4 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur-sm sm:px-4 sm:py-6">
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[calc(100vh-1rem)] w-full overflow-y-auto rounded-[2rem] bg-white p-5 shadow-2xl sm:max-h-[calc(100vh-3rem)] sm:max-w-2xl"
      >
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-3">
            <div className="min-w-0 space-y-1 pr-2">
              <h2 className="text-xl font-semibold text-slate-900">Usuarios de la empresa</h2>
              <p className="text-sm text-slate-500">Consulta usuarios, crea nuevos accesos o edita los datos operativos sin tocar la clave.</p>
            </div>
            <button ref={closeButtonRef} type="button" className="btn btn-circle btn-ghost btn-sm shrink-0 self-start" onClick={onClose}>
              ✕
            </button>
          </div>

          {error ? <div className="alert alert-error text-sm">{error}</div> : null}

          <div className="rounded-[1.75rem] border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <div className="grid gap-4 sm:grid-cols-[1.1fr_0.9fr]">
              <section className="min-w-0 rounded-[1.5rem] border border-slate-200/90 bg-slate-50/50 p-3 sm:p-4">
                <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                  <button
                    type="button"
                    className={`relative pb-2 text-sm font-semibold transition ${activeTab === "users" ? "text-slate-900" : "text-slate-400"}`}
                    onClick={() => {
                      setActiveTab("users");
                      setMenuUserId(null);
                    }}
                  >
                    Usuarios actuales
                    <span className={`absolute inset-x-0 -bottom-2 h-0.5 rounded-full ${activeTab === "users" ? "bg-primary" : "bg-transparent"}`} />
                  </button>
                  <button
                    type="button"
                    className={`relative pb-2 text-sm font-semibold transition ${activeTab === "form" ? "text-slate-900" : "text-slate-400"}`}
                    onClick={() => {
                      setActiveTab("form");
                      setMenuUserId(null);
                    }}
                  >
                    {isEditing ? "Editar usuario" : "Crear usuario"}
                    <span className={`absolute inset-x-0 -bottom-2 h-0.5 rounded-full ${activeTab === "form" ? "bg-primary" : "bg-transparent"}`} />
                  </button>
                </div>

                {activeTab === "users" ? (
                  <>
                    <label className="mt-4 block">
                      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-3 shadow-sm">
                        <span className="text-sm text-slate-400">⌕</span>
                        <input
                          type="text"
                          className="w-full bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
                          value={search}
                          onChange={(event) => setSearch(event.target.value)}
                          placeholder="Buscar usuarios..."
                        />
                      </div>
                    </label>

                    <div className="mt-4 max-h-[26rem] space-y-3 overflow-y-auto pr-1">
                      {filteredUsers.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
                          No encontramos usuarios con ese criterio.
                        </div>
                      ) : null}

                      {filteredUsers.map((user) => {
                        const canManage = canManageUser(user);
                        const isCurrentUser = user.userId === currentUserId;
                        const menuOpen = menuUserId === user.userId;

                        return (
                          <article key={user.userId} className="relative rounded-[1.4rem] border border-slate-200 bg-white px-4 py-4 shadow-sm">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="truncate text-base font-semibold text-slate-900">{user.username}</p>
                                  {user.isCompanyPrimaryAdmin ? <span className="badge badge-primary badge-sm">Principal</span> : null}
                                  {isCurrentUser ? <span className="badge badge-outline badge-sm">Tu cuenta</span> : null}
                                </div>
                                <p className="mt-1 text-sm text-slate-700">{user.role === "Admin" ? "Administrador" : user.technicianName ?? "Técnico"}</p>
                                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                  <span className="badge badge-outline badge-sm">{user.role === "Admin" ? "Admin" : "Técnico"}</span>
                                  {user.role === "Technician" && user.technicianPhone ? <span>{user.technicianPhone}</span> : null}
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                <span
                                  className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold ${user.isActive ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"}`}
                                >
                                  <span className={`h-2.5 w-2.5 rounded-full border-2 ${user.isActive ? "border-emerald-400 bg-white" : "border-slate-300 bg-white"}`} />
                                  {user.isActive ? "Activo" : "Inactivo"}
                                </span>

                                {canManage ? (
                                  <div className="relative">
                                    <button
                                      type="button"
                                      className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-b from-rose-400 to-red-500 text-lg font-bold text-white shadow-sm transition hover:scale-[1.02]"
                                      aria-label={`Acciones para ${user.username}`}
                                      onClick={() => setMenuUserId((current) => current === user.userId ? null : user.userId)}
                                    >
                                      ⋯
                                    </button>

                                    {menuOpen ? (
                                      <div className="absolute right-0 top-11 z-10 min-w-44 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                                        <button
                                          type="button"
                                          className="w-full rounded-xl px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-50"
                                          onClick={() => handleEditUser(user)}
                                        >
                                          Editar usuario
                                        </button>
                                        <button
                                          type="button"
                                          className="w-full rounded-xl px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-50"
                                          onClick={() => {
                                            setResetUserId(user.userId);
                                            setResetPassword("");
                                            setMenuUserId(null);
                                          }}
                                        >
                                          Resetear clave
                                        </button>
                                        <button
                                          type="button"
                                          className="w-full rounded-xl px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-50"
                                          onClick={() => {
                                            setMenuUserId(null);
                                            void onSetUserStatus(user.userId, !user.isActive);
                                          }}
                                        >
                                          {user.isActive ? "Desactivar" : "Activar"}
                                        </button>
                                      </div>
                                    ) : null}
                                  </div>
                                ) : null}
                              </div>
                            </div>

                            {!canManage && !isCurrentUser && user.role === "Admin" ? (
                              <p className="mt-3 text-xs text-slate-500">Solo el admin principal puede gestionar otros administradores.</p>
                            ) : null}

                            {isCurrentUser ? (
                              <p className="mt-3 text-xs text-slate-500">Tu propia clave se cambia desde “Cambiar mi clave”.</p>
                            ) : null}
                          </article>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{isEditing ? "Editar usuario" : "Crear usuario"}</p>
                        <p className="text-xs text-slate-500">{isEditing ? "Actualiza los datos del usuario sin modificar la clave." : "Crea un nuevo acceso para un admin o técnico de la empresa."}</p>
                      </div>
                      {isEditing ? (
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          onClick={resetToCreateMode}
                        >
                          Nuevo usuario
                        </button>
                      ) : null}
                    </div>

                    <div className="grid gap-3">
                      {isEditing ? (
                        <div className="form-control w-full">
                          <span className="label-text mb-1 text-sm font-medium text-slate-600">Rol</span>
                          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700">
                            {effectiveRole === "Admin" ? "Administrador" : "Técnico"}
                          </div>
                        </div>
                      ) : (
                        <label className="form-control w-full">
                          <span className="label-text mb-1 text-sm font-medium text-slate-600">Rol</span>
                          <select
                            className="select select-bordered w-full"
                            value={form.role}
                            onChange={(event) =>
                              setForm((current) => ({
                                ...current,
                                role: event.target.value as UserRole,
                                technicianName: event.target.value === "Technician" ? current.technicianName : "",
                                technicianPhone: event.target.value === "Technician" ? current.technicianPhone : "",
                              }))
                            }
                          >
                            <option value="Technician">Técnico</option>
                            {canCreateAdmins ? <option value="Admin">Administrador</option> : null}
                          </select>
                        </label>
                      )}

                      <label className="form-control w-full">
                        <span className="label-text mb-1 text-sm font-medium text-slate-600">Usuario</span>
                        <input
                          className="input input-bordered w-full"
                          value={form.username}
                          onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))}
                          placeholder="nuevo-usuario"
                        />
                      </label>

                      {!isEditing ? (
                        <label className="form-control w-full">
                          <span className="label-text mb-1 text-sm font-medium text-slate-600">Clave inicial</span>
                          <input
                            type="password"
                            className="input input-bordered w-full"
                            value={form.password}
                            onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                            placeholder="Clave inicial"
                          />
                        </label>
                      ) : null}

                      {isTechnician ? (
                        <>
                          <label className="form-control w-full">
                            <span className="label-text mb-1 text-sm font-medium text-slate-600">Nombre del técnico</span>
                            <input
                              className="input input-bordered w-full"
                              value={form.technicianName}
                              onChange={(event) => setForm((current) => ({ ...current, technicianName: event.target.value }))}
                              placeholder="Pedro Gómez"
                            />
                          </label>

                          <label className="form-control w-full">
                            <span className="label-text mb-1 text-sm font-medium text-slate-600">Teléfono del técnico</span>
                            <input
                              className="input input-bordered w-full"
                              value={form.technicianPhone}
                              onChange={(event) => setForm((current) => ({ ...current, technicianPhone: event.target.value }))}
                              placeholder="809-555-0109"
                            />
                          </label>
                        </>
                      ) : null}
                    </div>

                    <div className="grid gap-2 pt-2 sm:grid-cols-2">
                      <button type="button" className="btn btn-primary" disabled={isSubmitDisabled} onClick={() => void handleSubmit()}>
                        {submitting ? "Guardando..." : isEditing ? "Guardar cambios" : effectiveRole === "Admin" ? "Crear administrador" : "Crear técnico"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => {
                          setActiveTab("users");
                          setMenuUserId(null);
                        }}
                      >
                        Volver a usuarios
                      </button>
                    </div>
                  </div>
                )}
              </section>

              <aside className="rounded-[1.5rem] border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-sm font-semibold text-slate-800">Resumen rápido</p>
                <div className="mt-3 grid gap-3 text-sm text-slate-600">
                  <div className="rounded-2xl bg-slate-50 px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Usuarios activos</p>
                    <p className="mt-1 text-lg font-semibold text-slate-900">{users.filter((user) => user.isActive).length}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Administradores</p>
                    <p className="mt-1 text-lg font-semibold text-slate-900">{users.filter((user) => user.role === "Admin").length}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Técnicos</p>
                    <p className="mt-1 text-lg font-semibold text-slate-900">{users.filter((user) => user.role === "Technician").length}</p>
                  </div>
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-3 text-xs leading-5 text-slate-500">
                    {isEditing
                      ? "En edición no se cambia la clave. Si necesitas una nueva, usa la opción de resetear clave desde el menú del usuario."
                      : "Usa el menú de tres puntos para editar, resetear clave o activar/desactivar cada usuario administrable."}
                  </div>
                </div>
              </aside>
            </div>
          </div>

          <div className="pt-1">
            <button type="button" className="btn btn-ghost w-full" onClick={onClose}>
              Cerrar
            </button>
          </div>
        </div>

        {resetUser ? (
          <div
            className="fixed inset-0 z-10 flex items-center justify-center bg-slate-950/25 p-4"
          >
            <div
              className="w-full max-w-sm rounded-[1.75rem] bg-white p-5 shadow-2xl"
              role="dialog"
              aria-modal="true"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">Resetear clave</h3>
                  <p className="text-sm text-slate-500">Nueva clave para {resetUser.username}.</p>
                </div>
                <button
                  type="button"
                  className="btn btn-circle btn-ghost btn-sm"
                  onClick={() => {
                    setResetUserId(null);
                    setResetPassword("");
                  }}
                >
                  ✕
                </button>
              </div>

              <label className="form-control mt-4 w-full">
                <span className="label-text mb-1 text-sm font-medium text-slate-600">Nueva clave</span>
                <input
                  type="password"
                  className="input input-bordered w-full"
                  value={resetPassword}
                  onChange={(event) => setResetPassword(event.target.value)}
                  placeholder="Escribe la clave nueva"
                />
              </label>

              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                <button type="button" className="btn btn-primary" disabled={submitting || !resetPassword.trim()} onClick={() => void handleResetPassword()}>
                  {submitting ? "Guardando..." : "Guardar clave"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setResetUserId(null);
                    setResetPassword("");
                  }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
