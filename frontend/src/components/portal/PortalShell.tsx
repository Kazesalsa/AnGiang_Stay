"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowLeft, Compass, LogOut } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

export interface PortalNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface PortalShellProps {
  title: string;
  subtitle: string;
  roleLabel: string;
  navItems: PortalNavItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  children: React.ReactNode;
}

export function PortalShell({
  title,
  subtitle,
  roleLabel,
  navItems,
  activeTab,
  onTabChange,
  children,
}: PortalShellProps) {
  const { user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f4efeb]">
      {/* Forest Dark Sidebar */}
      <aside className="w-full lg:w-64 shrink-0 bg-[#122a21] text-white flex flex-col lg:sticky lg:top-0 lg:h-screen">
        <div className="p-5 border-b border-white/10 flex items-center justify-between lg:block">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-[#d4af37]/20 border border-[#f0d870]/40 flex items-center justify-center text-[#f0d870]">
              <Compass className="w-5 h-5" />
            </span>
            <div>
              <span className="font-serif text-lg font-bold text-[#f0d870] block leading-none">
                AnGiangStay
              </span>
              <span className="text-[10px] uppercase tracking-[0.18em] text-white/60">
                {roleLabel}
              </span>
            </div>
          </Link>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-y-auto flex-1 min-h-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={clsx(
                  "flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-all cursor-pointer",
                  active
                    ? "bg-[#d4af37] text-[#122a21] font-bold shadow-sm"
                    : "text-white/80 hover:bg-white/10 hover:text-white"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge != null && item.badge > 0 && (
                  <span
                    className={clsx(
                      "px-2 py-0.5 rounded-full text-[10px] font-bold",
                      active ? "bg-[#122a21] text-[#f0d870]" : "bg-[#d4af37] text-[#122a21]"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 pb-6 lg:pb-12 border-t border-white/10 space-y-2 text-xs mt-auto shrink-0">
          {user && (
            <div className="px-2 pb-2 border-b border-white/10">
              <div className="font-semibold text-[#f0d870] truncate">{user.fullName}</div>
              <div className="text-white/60 truncate">{user.email}</div>
            </div>
          )}
          <Link
            href="/"
            className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Về trang khách
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-rose-300 hover:bg-rose-500/15 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Đăng xuất
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-black/5 px-6 py-5">
          <h1 className="font-serif text-2xl font-bold text-[#1c3d31]">{title}</h1>
          <p className="text-xs text-[#6b7280] mt-0.5">{subtitle}</p>
        </header>
        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
