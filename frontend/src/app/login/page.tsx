"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Lock, Mail } from "lucide-react";
import { AuthLink, AuthShell, Field, FormAlert, PasswordField } from "@/components/ui/AuthForm";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { safeInternalPath } from "@/lib/format";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HOME_BY_ROLE = { ADMIN: "/admin", HOST: "/host", CUSTOMER: "/account" } as const;

function LoginForm() {
  const router = useRouter();
  const redirect = useSearchParams().get("redirect");
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanEmail = email.trim();
    const next: typeof errors = {};
    if (!cleanEmail) next.email = "Vui lòng nhập địa chỉ Email.";
    else if (!EMAIL_RE.test(cleanEmail))
      next.email = "Email chưa đúng định dạng (ví dụ: ten@gmail.com).";
    if (!password) next.password = "Vui lòng nhập mật khẩu.";
    setErrors(next);
    if (next.email || next.password) return;

    setLoading(true);
    try {
      const user = await login(cleanEmail, password);
      router.push(safeInternalPath(redirect, HOME_BY_ROLE[user.role] || "/account"));
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setErrors({ email: err.fieldErrors?.email, password: err.fieldErrors?.password });
        setFormError(err.message);
      } else {
        setFormError("Đăng nhập thất bại. Vui lòng kiểm tra lại email và mật khẩu.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <FormAlert message={formError} />
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field
          id="login-email"
          label="Email tài khoản"
          type="email"
          autoComplete="email"
          placeholder="ten@gmail.com"
          icon={<Mail />}
          value={email}
          error={errors.email}
          onChange={(e) => {
            setEmail(e.target.value);
            setErrors((p) => ({ ...p, email: undefined }));
          }}
        />
        <PasswordField
          id="login-password"
          label="Mật khẩu"
          autoComplete="current-password"
          placeholder="Nhập mật khẩu"
          icon={<Lock />}
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            setErrors((p) => ({ ...p, password: undefined }));
          }}
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full ag-btn-gold py-3 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}Đăng nhập
        </button>
      </form>
    </>
  );
}

export default function LoginPage() {
  return (
    <AuthShell
      title="Đăng Nhập Tài Khoản"
      footer={
        <>
          Chưa có tài khoản? <AuthLink href="/register">Đăng ký ngay</AuthLink>
        </>
      }
    >
      <Suspense fallback={<div className="h-44 rounded-xl bg-[#f4efeb]/60 animate-pulse" />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
