"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { Loader2 } from "lucide-react";
import { AuthLink, AuthShell, Field, FormAlert, PasswordField } from "@/components/ui/AuthForm";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { isValidVnPhone, safeInternalPath } from "@/lib/format";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type FieldName = "fullName" | "email" | "phone" | "password";
type Errors = Partial<Record<FieldName, string>>;
const ORDER: FieldName[] = ["fullName", "email", "phone", "password"];
const IDS: Record<FieldName, string> = {
  fullName: "reg-fullname",
  email: "reg-email",
  phone: "reg-phone",
  password: "reg-password",
};

function validate(v: Record<FieldName, string>): Errors {
  const e: Errors = {};
  if (!v.fullName.trim()) e.fullName = "Vui lòng nhập họ và tên.";
  else if (v.fullName.trim().length < 2) e.fullName = "Họ và tên cần có ít nhất 2 ký tự.";
  if (!v.email.trim()) e.email = "Vui lòng nhập địa chỉ Email.";
  else if (!EMAIL_RE.test(v.email.trim()))
    e.email = "Email không đúng định dạng (ví dụ: ten@gmail.com).";
  if (!v.phone.trim()) e.phone = "Vui lòng nhập số điện thoại liên hệ.";
  else if (!isValidVnPhone(v.phone))
    e.phone =
      "Số điện thoại không hợp lệ: cần 10 chữ số đầu 03/05/07/08/09 (VD: 0901234567 hoặc +84901234567).";
  if (!v.password) e.password = "Vui lòng nhập mật khẩu.";
  else if (v.password.length < 8)
    e.password = `Mật khẩu cần ít nhất 8 ký tự (bạn mới nhập ${v.password.length} ký tự).`;
  return e;
}

function RegisterForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const { register } = useAuth();
  const [role, setRole] = useState<"CUSTOMER" | "HOST">(
    sp.get("role") === "HOST" ? "HOST" : "CUSTOMER",
  );
  const [values, setValues] = useState<Record<FieldName, string>>({
    fullName: "",
    email: "",
    phone: "",
    password: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const showErrors = (next: Errors) => {
    setErrors(next);
    const first = ORDER.find((f) => next[f]);
    if (first) document.getElementById(IDS[first])?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const clientErrors = validate(values);
    if (Object.keys(clientErrors).length > 0) return showErrors(clientErrors);

    setErrors({});
    setLoading(true);
    try {
      const user = await register({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        password: values.password,
        role,
      });
      router.push(
        safeInternalPath(sp.get("redirect"), user.role === "HOST" ? "/host" : "/account"),
      );
    } catch (err: unknown) {
      if (!(err instanceof ApiError)) return setFormError("Đăng ký thất bại. Vui lòng thử lại.");
      const mapped: Errors = {};
      for (const f of ORDER) if (err.fieldErrors?.[f]) mapped[f] = err.fieldErrors[f];
      if (err.errorCode === "EMAIL_ALREADY_EXISTS")
        mapped.email ||= err.message || "Email đã được sử dụng";
      if (err.errorCode === "PHONE_ALREADY_EXISTS")
        mapped.phone ||= err.message || "Số điện thoại đã được sử dụng";
      if (Object.keys(mapped).length > 0) showErrors(mapped);
      else setFormError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const bind = (name: FieldName) => ({
    id: IDS[name],
    value: values[name],
    error: errors[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setValues((prev) => ({ ...prev, [name]: e.target.value }));
      if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
    },
  });

  return (
    <>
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
                : "text-[#6b7280] hover:text-[#1c3d31]",
            )}
          >
            {r === "CUSTOMER" ? "Khách du lịch" : "Chủ Homestay"}
          </button>
        ))}
      </div>
      <FormAlert message={formError} />
      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <Field
          label="Họ và tên"
          type="text"
          autoComplete="name"
          placeholder="Nguyễn Văn A"
          {...bind("fullName")}
        />
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="ten@gmail.com"
          {...bind("email")}
        />
        <Field
          label="Số điện thoại"
          hint="VD: 0901234567, +84901234567"
          type="tel"
          autoComplete="tel"
          placeholder="0901234567"
          {...bind("phone")}
        />
        <PasswordField
          label="Mật khẩu"
          hint="Tối thiểu 8 ký tự"
          autoComplete="new-password"
          placeholder="Nhập tối thiểu 8 ký tự"
          {...bind("password")}
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full ag-btn-gold py-3 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-2"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}Đăng ký tài khoản
        </button>
      </form>
    </>
  );
}

export default function RegisterPage() {
  return (
    <AuthShell
      title="Tạo Tài Khoản Mới"
      footer={
        <>
          Đã có tài khoản? <AuthLink href="/login">Đăng nhập</AuthLink>
        </>
      }
    >
      <Suspense fallback={<div className="h-64 rounded-xl bg-[#f4efeb]/60 animate-pulse" />}>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
