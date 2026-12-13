"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import {
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";

interface SiteHeaderProps {
  /** Luôn hiện nền trắng mờ (dùng cho trang Bản đồ, Checkout, Login, Portal) */
  solid?: boolean;
}

const NAV_ITEMS = [
  { href: "/", label: "Trang Chủ" },
  { href: "/homestays", label: "Homestay" },
  { href: "/experiences", label: "Trải Nghiệm" },
  { href: "/map", label: "Bản Đồ" },
  { href: "/blog", label: "Cẩm Nang" },
];

export function SiteHeader({ solid = false }: SiteHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [scrolled, setScrolled] = useState(solid);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (solid) {
      setScrolled(true);
      return;
    }
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [solid]);

  const portalLink =
    user?.role === "ADMIN"
      ? { href: "/admin", label: "Admin BI", icon: ShieldCheck }
      : user?.role === "HOST"
      ? { href: "/host", label: "Portal Host", icon: LayoutDashboard }
      : { href: "/account", label: "Đơn của tôi", icon: UserIcon };

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    router.push("/");
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname?.startsWith(href);
  };

  return (
    <header
      className={clsx(
        "fixed top-0 inset-x-0 z-50 transition-all duration-400 ease-out",
        scrolled
          ? "bg-white/95 backdrop-blur-md shadow-[0_2px_20px_rgba(0,0,0,0.08)] border-b border-black/5"
          : "bg-gradient-to-b from-black/45 to-transparent"
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <span
            className={clsx(
              "w-10 h-10 rounded-full flex items-center justify-center border transition-all duration-300",
              scrolled
                ? "bg-[#1c3d31] text-[#f0d870] border-[#1c3d31]"
                : "bg-white/15 text-[#f0d870] border-white/30 backdrop-blur-sm group-hover:bg-[#d4af37] group-hover:text-[#122a21]"
            )}
          >
            <Compass className="w-5 h-5" />
          </span>
          <div className="flex flex-col leading-tight">
            <span
              className={clsx(
                "font-serif text-lg font-bold tracking-tight transition-colors",
                scrolled ? "text-[#1c3d31]" : "text-white"
              )}
            >
              AnGiang<span className="text-[#d4af37] italic">Stay</span>
            </span>
            <span
              className={clsx(
                "text-[10px] uppercase tracking-[0.18em] font-medium",
                scrolled ? "text-[#6b7280]" : "text-white/75"
              )}
            >
              ThatSon Local
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              data-active={isActive(item.href) ? "true" : "false"}
              className={clsx(
                "ag-nav-link text-sm font-medium transition-colors",
                scrolled
                  ? isActive(item.href)
                    ? "text-[#1c3d31] font-semibold"
                    : "text-[#2c2c2c] hover:text-[#1c3d31]"
                  : isActive(item.href)
                  ? "text-[#f0d870] font-semibold"
                  : "text-white/90 hover:text-white"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <>
              <Link
                href={portalLink.href}
                className={clsx(
                  "inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all duration-300",
                  scrolled
                    ? "bg-[#1c3d31] text-white hover:bg-[#122a21]"
                    : "bg-white/15 text-white border border-white/30 backdrop-blur-sm hover:bg-[#d4af37] hover:text-[#122a21] hover:border-[#d4af37]"
                )}
              >
                <portalLink.icon className="w-4 h-4" />
                <span className="max-w-[130px] truncate">{user.fullName}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                className={clsx(
                  "p-2 rounded-full transition-colors cursor-pointer",
                  scrolled
                    ? "text-[#6b7280] hover:bg-[#f4efeb] hover:text-[#1c3d31]"
                    : "text-white/80 hover:bg-white/15 hover:text-white"
                )}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={clsx(
                  "px-4 py-2 rounded-full text-sm font-medium transition-all duration-300",
                  scrolled
                    ? "text-[#1c3d31] hover:bg-[#f4efeb]"
                    : "text-white hover:bg-white/15"
                )}
              >
                Đăng nhập
              </Link>
              <Link
                href="/register"
                className="ag-btn-gold px-5 py-2 text-sm inline-flex items-center"
              >
                Đăng ký
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Mở menu"
          className={clsx(
            "md:hidden p-2 rounded-xl transition-colors",
            scrolled ? "text-[#1c3d31] hover:bg-[#f4efeb]" : "text-white hover:bg-white/15"
          )}
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-black/5 shadow-xl px-5 py-4 space-y-3">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={clsx(
                "block py-2 text-sm font-medium border-b border-black/5",
                isActive(item.href) ? "text-[#1c3d31] font-semibold" : "text-[#2c2c2c]"
              )}
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-2 flex flex-col gap-2">
            {user ? (
              <>
                <Link
                  href={portalLink.href}
                  onClick={() => setMobileOpen(false)}
                  className="ag-btn-forest px-4 py-2.5 text-center text-sm"
                >
                  {portalLink.label} ({user.fullName})
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-4 py-2 text-sm text-rose-700 font-medium text-center"
                >
                  Đăng xuất
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="px-4 py-2.5 rounded-full border border-[#1c3d31]/20 text-center text-sm font-semibold text-[#1c3d31]"
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="ag-btn-gold px-4 py-2.5 text-center text-sm"
                >
                  Đăng ký
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
