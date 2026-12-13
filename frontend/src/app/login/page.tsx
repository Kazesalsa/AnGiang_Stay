"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Compass, Loader2, Lock, Mail } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await login(email.trim(), password);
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
      setError(
        err instanceof ApiError
          ? err.message
          : "Đăng nhập thất bại. Vui lòng kiểm tra lại email và mật khẩu."
      );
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

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[#1c3d31] mb-1.5">
            Email tài khoản
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#6b7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              placeholder="ten@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-black/15 text-sm focus:outline-none focus:border-[#1c3d31]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1c3d31] mb-1.5">
            Mật khẩu
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#6b7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-black/15 text-sm focus:outline-none focus:border-[#1c3d31]"
            />
          </div>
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
          <div className="text-center space-y-2">
            <span className="w-12 h-12 rounded-2xl bg-[#1c3d31] text-[#f0d870] inline-flex items-center justify-center">
              <Compass className="w-6 h-6" />
            </span>
            <h1 className="font-serif text-3xl font-bold text-[#1c3d31]">
              Đăng Nhập AnGiangStay
            </h1>
            <p className="text-xs text-[#6b7280]">
              Quản lý đặt phòng, tải hợp đồng PDF hoặc vào Portal Chủ Homestay / Admin
            </p>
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
