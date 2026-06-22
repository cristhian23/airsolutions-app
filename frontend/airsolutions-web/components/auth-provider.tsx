"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, getMe, login as loginRequest, logout as logoutRequest, startViewAsTechnician, stopViewAsTechnician, updateMyTechnicianLocation } from "@/lib/api";
import { getTechnicianLocationIfAlreadyGranted } from "@/lib/technician-location";
import type { AuthMe } from "@/lib/types";

interface AuthContextValue {
  me: AuthMe | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<AuthMe>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<AuthMe | null>;
  viewAsTechnician: (technicianId: string) => Promise<AuthMe>;
  clearViewAsTechnician: () => Promise<AuthMe>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<AuthMe | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const authMe = await getMe();
      setMe(authMe);

      if (authMe.actualRole === "Technician") {
        void getTechnicianLocationIfAlreadyGranted()
          .then(async (location) => {
            if (!location) {
              return;
            }

            await updateMyTechnicianLocation(location);
          })
          .catch(() => undefined);
      }

      return authMe;
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        setMe(null);
        return null;
      }

      throw caught;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshMe().catch(() => undefined);
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [refreshMe]);

  const value = useMemo<AuthContextValue>(
    () => ({
      me,
      isLoading,
      login: async (username, password) => {
        const authMe = await loginRequest(username, password);
        setMe(authMe);
        return authMe;
      },
      logout: async () => {
        await logoutRequest();
        setMe(null);
      },
      refreshMe,
      viewAsTechnician: async (technicianId) => {
        const authMe = await startViewAsTechnician(technicianId);
        setMe(authMe);
        return authMe;
      },
      clearViewAsTechnician: async () => {
        const authMe = await stopViewAsTechnician();
        setMe(authMe);
        return authMe;
      },
    }),
    [isLoading, me, refreshMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
