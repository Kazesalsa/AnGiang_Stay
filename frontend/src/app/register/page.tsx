"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { AlertCircle, Compass, Loader2 } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register } = useAuth();

  const initialRole = searchParams.get("role") === "HOST" ? "HOST" : "CUSTOMER";
  const [role, setRole] = useState<"CUSTOMER" | "HOST">(initialRole);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role,
      });
      router.push(user.role === "HOST" ? "/host" : "/account");
    } catch (err: unknown) {
      setError(
        err instanceof ApiError ? err.message : "Đăng ký thất bại. Vui lòng thử lại."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Role Toggle */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#f4efeb]">
        {(["CUSTOMER", "HOST"] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRole(r)}
            className={clsx(
              "py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer",
              role === r
                ? "bg-[#1c3d31] text-[#f0d870] shadow-sm"
                : "text-[#6b7280] hover:text-[#1c3d31]"
            )}
          >
            {r === "CUSTOMER" ? "Khách du lịch" : "Chủ Homestay (Host)"}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-[#1c3d31] mb-1">
            Họ và tên
          </label>
          <input
            type="text"
            required
            placeholder="Nguyễn Văn A"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 text-sm focus:outline-none focus:border-[#1c3d31]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1c3d31] mb-1">
            Email
          </label>
          <input
            type="email"
            required
            placeholder="ten@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 text-sm focus:outline-none focus:border-[#1c3d31]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1c3d31] mb-1">
            Số điện thoại
          </label>
          <input
            type="tel"
            required
            placeholder="0901234567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 text-sm focus:outline-none focus:border-[#1c3d31]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1c3d31] mb-1">
            Mật khẩu (tối thiểu 8 ký tự)
          </label>
          <input
            type="password"
            required
            minLength={8}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 text-sm focus:outline-none focus:border-[#1c3d31]"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full ag-btn-gold py-3 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-2"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          Đăng ký tài khoản
        </button>
      </form>
    </>
  );
}

export default function RegisterPage() {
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
              Tạo Tài Khoản Mới
            </h1>
            <p className="text-xs text-[#6b7280]">
              Tham gia đặt phòng du lịch An Giang hoặc đăng ký làm Chủ Homestay
            </p>
          </div>

          <Suspense fallback={<div className="h-64 rounded-xl bg-[#f4efeb]/60 animate-pulse" />}>
            <RegisterForm />
          </Suspense>

          <p className="text-center text-xs text-[#6b7280]">
            Đã có tài khoản?{" "}
            <Link href="/login" className="font-semibold text-[#1c3d31] hover:text-[#d4af37]">
              Đăng nhập
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
