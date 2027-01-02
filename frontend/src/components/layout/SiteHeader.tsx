"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { LayoutDashboard, LogOut, Menu, ShieldCheck, User as UserIcon, X } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useAuth } from "@/lib/auth-context";

const NAV_ITEMS = [
  ["/", "Trang Chủ"],
  ["/homestays", "Homestay"],
  ["/experiences", "Trải Nghiệm"],
  ["/map", "Bản Đồ"],
  ["/blog", "Cẩm Nang"],
  ["/gioi-thieu", "Giới Thiệu"],
] as const;
const PORTAL_LINKS = {
  ADMIN: { href: "/admin", label: "Admin BI", icon: ShieldCheck },
  HOST: { href: "/host", label: "Portal Host", icon: LayoutDashboard },
  USER: { href: "/account", label: "Đơn của tôi", icon: UserIcon },
};

export function SiteHeader({ solid = false }: { solid?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [scrolled, setScrolled] = useState(solid);
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMenu = () => setMobileOpen(false);

  useEffect(() => {
    if (solid) return setScrolled(true);
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [solid]);

  const portal =
    user?.role === "ADMIN"
      ? PORTAL_LINKS.ADMIN
      : user?.role === "HOST"
        ? PORTAL_LINKS.HOST
        : PORTAL_LINKS.USER;
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : !!pathname?.startsWith(href);
  const handleLogout = async () => {
    await logout();
    closeMenu();
    router.push("/");
  };
  const tone = (light: string, dark: string) => (scrolled ? light : dark);

  return (
    <header
      className={clsx(
        "fixed top-0 inset-x-0 z-50 transition-all duration-400 ease-out",
        scrolled
          ? "bg-white/95 backdrop-blur-md shadow-[0_2px_20px_rgba(0,0,0,0.08)] border-b border-black/5"
          : "bg-gradient-to-b from-black/50 to-transparent",
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        <Link href="/" aria-label="ThatSon Trails Trang chủ" className="shrink-0">
          <BrandLogo variant={scrolled ? "dark" : "light"} layout="horizontal" eager />
        </Link>

        <nav className="hidden lg:flex items-center gap-6" aria-label="Điều hướng chính">
          {NAV_ITEMS.map(([href, label]) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                data-active={active ? "true" : "false"}
                className={clsx(
                  "ag-nav-link whitespace-nowrap text-sm font-medium transition-colors",
                  scrolled
                    ? active
                      ? "text-[#1c3d31] font-semibold"
                      : "text-[#2c2c2c] hover:text-[#1c3d31]"
                    : active
                      ? "text-[#f0d870] font-semibold"
                      : "text-white/90 hover:text-white",
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          {user ? (
            <>
              <Link
                href={portal.href}
                className={clsx(
                  "inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all duration-300",
                  tone(
                    "bg-[#1c3d31] text-white hover:bg-[#122a21]",
                    "bg-white/15 text-white border border-white/30 backdrop-blur-sm hover:bg-[#d4af37] hover:text-[#122a21] hover:border-[#d4af37]",
                  ),
                )}
              >
                <portal.icon className="w-4 h-4" />
                <span className="max-w-[130px] truncate">{user.fullName}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                aria-label="Đăng xuất"
                className={clsx(
                  "p-2 rounded-full transition-colors cursor-pointer",
                  tone(
                    "text-[#4b5563] hover:bg-[#f4efeb] hover:text-[#1c3d31]",
                    "text-white/80 hover:bg-white/15 hover:text-white",
                  ),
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
                  tone("text-[#1c3d31] hover:bg-[#f4efeb]", "text-white hover:bg-white/15"),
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

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Mở menu"
          className={clsx(
            "lg:hidden p-2 rounded-xl transition-colors",
            tone("text-[#1c3d31] hover:bg-[#f4efeb]", "text-white hover:bg-white/15"),
          )}
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-white border-t border-black/5 shadow-xl px-5 py-4 space-y-3">
          {NAV_ITEMS.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              onClick={closeMenu}
              className={clsx(
                "block py-2 text-sm font-medium border-b border-black/5",
                isActive(href) ? "text-[#1c3d31] font-semibold" : "text-[#2c2c2c]",
              )}
            >
              {label}
            </Link>
          ))}
          <div className="pt-2 flex flex-col gap-2">
            {user ? (
              <>
                <Link
                  href={portal.href}
                  onClick={closeMenu}
                  className="ag-btn-forest px-4 py-2.5 text-center text-sm"
                >
                  {portal.label} ({user.fullName})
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
                  onClick={closeMenu}
                  className="px-4 py-2.5 rounded-full border border-[#1c3d31]/20 text-center text-sm font-semibold text-[#1c3d31]"
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/register"
                  onClick={closeMenu}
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
