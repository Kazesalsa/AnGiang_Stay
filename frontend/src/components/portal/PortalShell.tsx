"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowLeft, LogOut } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useAuth } from "@/lib/auth-context";

interface PortalNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}
interface PortalShellProps {
  title: string;
  roleLabel?: string;
  headerRight?: React.ReactNode;
  navItems: PortalNavItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  children: React.ReactNode;
}
const FOOTER_LINK = "flex items-center gap-2 px-2.5 py-2 rounded-lg transition-colors";

export function PortalShell({
  title,
  roleLabel,
  headerRight,
  navItems,
  activeTab,
  onTabChange,
  children,
}: PortalShellProps) {
  const { user, logout } = useAuth();
  const router = useRouter();
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f4efeb]">
      <aside className="w-full lg:w-64 shrink-0 bg-[#122a21] text-white flex flex-col lg:sticky lg:top-0 lg:h-screen">
        <div className="px-4 sm:px-5 py-3 lg:py-4 border-b border-white/10 flex items-center justify-between gap-2">
          <Link href="/" className="inline-block focus:outline-none">
            <BrandLogo variant="light" layout="horizontal" subtitle={roleLabel} />
          </Link>
          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            <Link
              href="/"
              title="Về trang khách"
              aria-label="Về trang khách"
              className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            {user && (
              <button
                type="button"
                title="Đăng xuất"
                aria-label="Đăng xuất"
                onClick={async () => {
                  await logout();
                  router.push("/");
                }}
                className="p-2 rounded-lg text-rose-300 hover:bg-rose-500/15 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        <nav
          aria-label="Điều hướng quản lý"
          className="p-3 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-y-auto flex-1 min-h-0"
        >
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={clsx(
                  "flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0d870]",
                  active
                    ? "bg-[#d4af37] text-[#122a21] font-semibold"
                    : "text-white/80 hover:bg-white/10 hover:text-white",
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </span>
                {badge != null && badge > 0 && (
                  <span
                    className={clsx(
                      "px-2 py-0.5 rounded-full text-xs font-bold tabular-nums",
                      active ? "bg-[#122a21] text-[#f0d870]" : "bg-[#d4af37] text-[#122a21]",
                    )}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="hidden lg:block p-4 pb-6 border-t border-white/10 space-y-2 text-xs mt-auto shrink-0">
          {user && (
            <div className="flex items-center gap-2.5 px-2 pb-3 border-b border-white/10">
              <span className="w-8 h-8 rounded-lg bg-[#d4af37] text-[#122a21] font-bold text-xs flex items-center justify-center shrink-0">
                {user.fullName.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <div className="font-semibold text-[#f0d870] truncate">{user.fullName}</div>
                <div className="text-white/70 truncate">{user.email}</div>
              </div>
            </div>
          )}
          <Link
            href="/"
            className={`${FOOTER_LINK} text-white/80 hover:text-white hover:bg-white/10`}
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" /> Về trang khách
          </Link>
          {user && (
            <button
              type="button"
              onClick={async () => {
                await logout();
                router.push("/");
              }}
              className={`${FOOTER_LINK} w-full text-rose-300 hover:bg-rose-500/15 cursor-pointer`}
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" /> Đăng xuất
            </button>
          )}
        </div>
      </aside>
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-black/10 px-5 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold tracking-tight text-[#1c3d31]">{title}</h1>
          {headerRight && <div className="flex flex-wrap items-center gap-2">{headerRight}</div>}
        </header>
        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
