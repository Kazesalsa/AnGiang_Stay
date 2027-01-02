"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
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

const SESSION_HINT_KEY = "ag_has_session";
const AUTH_ROUTE_PREFIXES = ["/account", "/host", "/admin", "/checkout", "/payment"];

function isAuthRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return AUTH_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function readSessionHint(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SESSION_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

function writeSessionHint(active: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (active) window.localStorage.setItem(SESSION_HINT_KEY, "1");
    else window.localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    /* chế độ riêng tư / đầy bộ nhớ */
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const checkedServerRef = useRef(false);
  const pathname = usePathname();

  const refreshUser = useCallback(async () => {
    checkedServerRef.current = true;
    try {
      const me = await api.auth.me();
      writeSessionHint(true);
      setUser(me);
    } catch {
      writeSessionHint(false);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (checkedServerRef.current) return;
    if (readSessionHint() || isAuthRoute(pathname)) {
      setLoading(true);
      void refreshUser();
    } else {
      setLoading(false);
    }
  }, [pathname, refreshUser]);

  useEffect(() => {
    if (!pathname) return;
    captureUtm();
    trackEvent("page_view", {
      pathname,
      search: typeof window !== "undefined" ? window.location.search : "",
    });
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
    checkedServerRef.current = true;
    writeSessionHint(true);
    setStoredToken(res.accessToken);
    setUser(res.user);
    setLoading(false);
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
      checkedServerRef.current = true;
      writeSessionHint(false);
      setStoredToken(null);
      setUser(null);
      setLoading(false);
    }
  }, []);

  const effectiveLoading = loading || (!checkedServerRef.current && !user && isAuthRoute(pathname));

  return (
    <AuthContext.Provider
      value={{ user, loading: effectiveLoading, refreshUser, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth phải được gọi bên trong AuthProvider");
  return ctx;
}
