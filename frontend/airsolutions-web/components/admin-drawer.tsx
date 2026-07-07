"use client";

import Link from "next/link";
import type { Technician } from "@/lib/types";
import type { AuthMe } from "@/lib/types";

interface AdminDrawerProps {
  me: AuthMe;
  technicians: Technician[];
  onOpenAppointmentForm: () => void;
  onOpenCustomerForm: () => void;
  onOpenCompanyUserForm: () => void;
  onOpenTechnicianLocations: () => void;
  onChangePassword: () => void;
  onLogout: () => void;
  onNavigate?: () => void;
}

export function AdminDrawer({
  me,
  technicians,
  onOpenAppointmentForm,
  onOpenCustomerForm,
  onOpenCompanyUserForm,
  onOpenTechnicianLocations,
  onChangePassword,
  onLogout,
  onNavigate,
}: AdminDrawerProps) {
  const isAdmin = me.effectiveRole === "Admin";
  const displayName = isAdmin ? me.username : (me.technicianName ?? me.username);
  const roleLabel = me.actualRole === "Admin" ? "Administrador" : "Técnico";

  return (
    <div className="flex h-full flex-col gap-6">
      {/* Account section — always visible */}
      <section>
        <p className="as-eyebrow mb-3">Cuenta</p>
        <div className="as-panel px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{displayName}</p>
              <p className="text-xs text-slate-500">{roleLabel}</p>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            className="btn btn-outline btn-sm w-full justify-start gap-2"
            onClick={() => {
              onNavigate?.();
              onChangePassword();
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
            </svg>
            Cambiar clave
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm w-full justify-start gap-2 text-slate-600 hover:text-red-600"
            onClick={() => {
              onNavigate?.();
              onLogout();
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 001 1h5a1 1 0 100-2H4V5h4a1 1 0 100-2H3zm11.707 3.293a1 1 0 010 1.414L12.414 10l2.293 2.293a1 1 0 01-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0z" clipRule="evenodd" />
              <path fillRule="evenodd" d="M10 10a1 1 0 011-1h6a1 1 0 110 2h-6a1 1 0 01-1-1z" clipRule="evenodd" />
            </svg>
            Cerrar sesión
          </button>
        </div>
      </section>

      {/* Admin tools section */}
      {isAdmin ? (
        <section>
          <p className="as-eyebrow mb-3">Herramientas</p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              className="btn btn-primary btn-sm w-full justify-start gap-2"
              onClick={() => {
                onNavigate?.();
                onOpenAppointmentForm();
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
              Nuevo servicio
            </button>

            <button
              type="button"
              className="btn btn-outline btn-sm w-full justify-start gap-2"
              onClick={() => {
                onNavigate?.();
                onOpenCustomerForm();
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
              </svg>
              Clientes
            </button>

            <button
              type="button"
              className="btn btn-outline btn-sm w-full justify-start gap-2"
              onClick={() => {
                onNavigate?.();
                onOpenCompanyUserForm();
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z" />
              </svg>
              Usuarios
            </button>

            <button
              type="button"
              className="btn btn-outline btn-sm w-full justify-start gap-2"
              onClick={() => {
                onNavigate?.();
                onOpenTechnicianLocations();
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
              </svg>
              Ubicaciones
            </button>

            <Link
              href="/reportes"
              className="btn btn-outline btn-sm w-full justify-start gap-2"
              onClick={() => onNavigate?.()}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-6-3a2 2 0 11-4 0 2 2 0 014 0zm-2 4a5 5 0 00-4.546 2.916A5.986 5.986 0 0010 16a5.986 5.986 0 004.546-2.084A5 5 0 0010 11z" clipRule="evenodd" />
              </svg>
              Reportes
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
