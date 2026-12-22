"use client";

import React, { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { BrandLogo } from "@/components/ui/BrandLogo";

export function AuthShell({
  title,
  footer,
  children,
}: {
  title: string;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#f4efeb] flex flex-col">
      <SiteHeader solid />
      <main className="flex-1 pt-28 pb-16 px-4 flex items-center justify-center">
        <div className="w-full max-w-md bg-white rounded-3xl p-8 border border-black/5 shadow-xl space-y-6">
          <div className="text-center space-y-2 flex flex-col items-center">
            <BrandLogo variant="dark" layout="stacked" subtitle="" />
            <h1 className="font-serif text-3xl font-bold text-[#1c3d31] pt-1">{title}</h1>
          </div>
          {children}
          <p className="text-center text-xs text-[#6b7280]">{footer}</p>
        </div>
      </main>
    </div>
  );
}

export const AuthLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="font-semibold text-[#1c3d31] hover:text-[#d4af37]">
    {children}
  </Link>
);

export const FormAlert = ({ message }: { message: string | null }) =>
  message ? (
    <div
      role="alert"
      className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2"
    >
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  ) : null;

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  icon?: React.ReactNode;
  trailing?: React.ReactNode;
}

export function Field({ id, label, hint, error, icon, trailing, ...input }: FieldProps) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label htmlFor={id} className="block text-xs font-semibold text-[#1c3d31]">
          {label}
        </label>
        {hint && <span className="text-xs text-[#6b7280]">{hint}</span>}
      </div>
      <div className="relative">
        {icon && (
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6b7280] [&>svg]:w-4 [&>svg]:h-4">
            {icon}
          </span>
        )}
        <input
          id={id}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          {...input}
          className={clsx(
            "w-full py-2.5 rounded-xl border text-sm focus:outline-none",
            icon ? "pl-10" : "pl-3.5",
            trailing ? "pr-10" : "pr-3.5",
            error
              ? "border-rose-400 bg-rose-50/30 focus:border-rose-600"
              : "border-black/15 focus:border-[#1c3d31]",
          )}
        />
        {trailing && <span className="absolute right-3 top-1/2 -translate-y-1/2">{trailing}</span>}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-rose-700 font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

export function PasswordField(props: Omit<FieldProps, "type" | "trailing">) {
  const [show, setShow] = useState(false);
  return (
    <Field
      {...props}
      type={show ? "text" : "password"}
      trailing={
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          className="text-[#6b7280] hover:text-[#1c3d31] cursor-pointer"
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      }
    />
  );
}
