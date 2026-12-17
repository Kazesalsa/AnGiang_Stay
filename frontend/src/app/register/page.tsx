"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+\-.\s]{9,20}$/;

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
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const nextFieldErrors: Record<string, string> = {};
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const digitCount = cleanPhone.replace(/\D/g, "").length;

    if (!cleanName) {
      nextFieldErrors.fullName = "Vui lòng nhập họ và tên.";
    } else if (cleanName.length < 2) {
      nextFieldErrors.fullName = "Họ và tên cần có ít nhất 2 ký tự.";
    }

    if (!cleanEmail) {
      nextFieldErrors.email = "Vui lòng nhập địa chỉ Email.";
    } else if (!EMAIL_RE.test(cleanEmail)) {
      nextFieldErrors.email = "Email chưa đúng định dạng (ví dụ: ten@gmail.com).";
    }

    if (!cleanPhone) {
      nextFieldErrors.phone = "Vui lòng nhập số điện thoại liên hệ.";
    } else if (!PHONE_RE.test(cleanPhone) || digitCount < 9 || digitCount > 15) {
      nextFieldErrors.phone = "Số điện thoại cần từ 9–15 chữ số (ví dụ: 0901234567).";
    }

    if (!password) {
      nextFieldErrors.password = "Vui lòng nhập mật khẩu.";
    } else if (password.length < 8) {
      nextFieldErrors.password = `Mật khẩu cần ít nhất 8 ký tự (bạn mới nhập ${password.length} ký tự).`;
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const user = await register({
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        password,
        role,
      });
      router.push(user.role === "HOST" ? "/host" : "/account");
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors);
        } else if (err.errorCode === "EMAIL_ALREADY_EXISTS") {
          setFieldErrors({ email: err.message });
        }
        setError(err.message);
      } else {
        setError("Đăng ký thất bại. Vui lòng thử lại.");
      }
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
            {r === "CUSTOMER" ? "Khách du lịch" : "Chủ Homestay"}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <div>
          <label
            htmlFor="reg-fullname"
            className="block text-xs font-semibold text-[#1c3d31] mb-1"
          >
            Họ và tên
          </label>
          <input
            id="reg-fullname"
            type="text"
            autoComplete="name"
            placeholder="Nguyễn Văn A"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (fieldErrors.fullName) {
                setFieldErrors((prev) => ({ ...prev, fullName: "" }));
              }
            }}
            className={clsx(
              "w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none",
              fieldErrors.fullName
                ? "border-rose-400 bg-rose-50/30 focus:border-rose-600"
                : "border-black/15 focus:border-[#1c3d31]"
            )}
          />
          {fieldErrors.fullName && (
            <p className="mt-1 text-xs text-rose-700 font-medium">{fieldErrors.fullName}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="reg-email"
            className="block text-xs font-semibold text-[#1c3d31] mb-1"
          >
            Email
          </label>
          <input
            id="reg-email"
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
              "w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none",
              fieldErrors.email
                ? "border-rose-400 bg-rose-50/30 focus:border-rose-600"
                : "border-black/15 focus:border-[#1c3d31]"
            )}
          />
          {fieldErrors.email && (
            <p className="mt-1 text-xs text-rose-700 font-medium">{fieldErrors.email}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="reg-phone"
              className="block text-xs font-semibold text-[#1c3d31]"
            >
              Số điện thoại
            </label>
            <span className="text-xs text-[#6b7280]">9–11 chữ số</span>
          </div>
          <input
            id="reg-phone"
            type="tel"
            autoComplete="tel"
            placeholder="0901234567"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (fieldErrors.phone) {
                setFieldErrors((prev) => ({ ...prev, phone: "" }));
              }
            }}
            className={clsx(
              "w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none",
              fieldErrors.phone
                ? "border-rose-400 bg-rose-50/30 focus:border-rose-600"
                : "border-black/15 focus:border-[#1c3d31]"
            )}
          />
          {fieldErrors.phone && (
            <p className="mt-1 text-xs text-rose-700 font-medium">{fieldErrors.phone}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="reg-password"
              className="block text-xs font-semibold text-[#1c3d31]"
            >
              Mật khẩu
            </label>
            <span className="text-xs text-[#6b7280]">Tối thiểu 8 ký tự</span>
          </div>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Nhập tối thiểu 8 ký tự"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: "" }));
                }
              }}
              className={clsx(
                "w-full pl-3.5 pr-10 py-2.5 rounded-xl border text-sm focus:outline-none",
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
          <div className="text-center space-y-2 flex flex-col items-center">
            <BrandLogo variant="dark" layout="stacked" subtitle="" />
            <h1 className="font-serif text-3xl font-bold text-[#1c3d31] pt-1">
              Tạo Tài Khoản Mới
            </h1>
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
