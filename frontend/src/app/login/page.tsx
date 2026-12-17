"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const nextFieldErrors: Record<string, string> = {};
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      nextFieldErrors.email = "Vui lòng nhập địa chỉ Email.";
    } else if (!EMAIL_RE.test(cleanEmail)) {
      nextFieldErrors.email = "Email chưa đúng định dạng (ví dụ: ten@gmail.com).";
    }
    if (!password) {
      nextFieldErrors.password = "Vui lòng nhập mật khẩu.";
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const user = await login(cleanEmail, password);
      const redirect = searchParams.get("redirect");
      if (redirect) {
        router.push(redirect);
      } else if (user.role === "ADMIN") {
        router.push("/admin");
      } else if (user.role === "HOST") {
        router.push("/host");
      } else {
        router.push("/account");
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors);
        }
        setError(err.message);
      } else {
        setError("Đăng nhập thất bại. Vui lòng kiểm tra lại email và mật khẩu.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="block text-xs font-semibold text-[#1c3d31] mb-1.5"
          >
            Email tài khoản
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#6b7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="ten@gmail.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: "" }));
                }
              }}
              className={clsx(
                "w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm focus:outline-none",
                fieldErrors.email
                  ? "border-rose-400 bg-rose-50/30 focus:border-rose-600"
                  : "border-black/15 focus:border-[#1c3d31]"
              )}
            />
          </div>
          {fieldErrors.email && (
            <p className="mt-1 text-xs text-rose-700 font-medium">{fieldErrors.email}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="block text-xs font-semibold text-[#1c3d31] mb-1.5"
          >
            Mật khẩu
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#6b7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: "" }));
                }
              }}
              className={clsx(
                "w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm focus:outline-none",
                fieldErrors.password
                  ? "border-rose-400 bg-rose-50/30 focus:border-rose-600"
                  : "border-black/15 focus:border-[#1c3d31]"
              )}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#1c3d31] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p className="mt-1 text-xs text-rose-700 font-medium">{fieldErrors.password}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full ag-btn-gold py-3 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          Đăng nhập
        </button>
      </form>
    </>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#f4efeb] flex flex-col">
      <SiteHeader solid />
      <main className="flex-1 pt-28 pb-16 px-4 flex items-center justify-center">
        <div className="w-full max-w-md bg-white rounded-3xl p-8 border border-black/5 shadow-xl space-y-6">
          <div className="text-center space-y-2 flex flex-col items-center">
            <BrandLogo variant="dark" layout="stacked" subtitle="" />
            <h1 className="font-serif text-3xl font-bold text-[#1c3d31] pt-1">
              Đăng Nhập Tài Khoản
            </h1>
          </div>

          <Suspense fallback={<div className="h-44 rounded-xl bg-[#f4efeb]/60 animate-pulse" />}>
            <LoginForm />
          </Suspense>

          <p className="text-center text-xs text-[#6b7280]">
            Chưa có tài khoản?{" "}
            <Link href="/register" className="font-semibold text-[#1c3d31] hover:text-[#d4af37]">
              Đăng ký ngay
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
