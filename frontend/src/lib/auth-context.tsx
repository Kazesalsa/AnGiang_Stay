"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { api, setStoredToken } from "@/lib/api";
import { captureUtm, trackEvent } from "@/lib/tracking";
import type { UserProfile } from "@/types/api";

type RegisterPayload = Parameters<typeof api.auth.register>[0];
interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: RegisterPayload) => Promise<UserProfile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();

  const refreshUser = useCallback(async () => {
    try {
      setUser(await api.auth.me());
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);
  useEffect(() => {
    if (!pathname) return;
    captureUtm();
    trackEvent("page_view", { pathname, search: typeof window !== "undefined" ? window.location.search : "" });
  }, [pathname]);

  useEffect(() => {
    const onPop = () => {
      captureUtm();
      trackEvent("page_view", {
        pathname: window.location.pathname,
        search: window.location.search,
      });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const start = useCallback((res: Awaited<ReturnType<typeof api.auth.login>>) => {
    setStoredToken(res.accessToken);
    setUser(res.user);
    return res.user;
  }, []);

  const login = useCallback(
    async (email: string, password: string) => start(await api.auth.login({ email, password })),
    [start],
  );
  const register = useCallback(
    async (payload: RegisterPayload) => start(await api.auth.register(payload)),
    [start],
  );
  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } catch {
      /* vẫn xóa phiên cục bộ */
    } finally {
      setStoredToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth phải được gọi bên trong AuthProvider");
  return ctx;
}
