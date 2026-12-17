import React from "react";
import clsx from "clsx";

interface BrandLogoProps {
  /** "dark" cho nền sáng (trắng/kem), "light" cho nền xanh rừng đậm hoặc ảnh tối */
  variant?: "dark" | "light";
  /** "horizontal" cho Header/Footer/Sidebar, "stacked" cho trang Đăng nhập/Đăng ký, "mark" chỉ biểu tượng */
  layout?: "horizontal" | "stacked" | "mark";
  subtitle?: string;
  className?: string;
  markClassName?: string;
}

export function BrandLogo({
  variant = "dark",
  layout = "horizontal",
  subtitle,
  className,
  markClassName,
}: BrandLogoProps) {
  const isLight = variant === "light";
  const mainStroke = isLight ? "#f4efeb" : "#1c3d31";
  const accentStroke = isLight ? "#f0d870" : "#b88924";
  const roofStroke = isLight ? "#f0d870" : "#1c3d31";
  const windowFill = isLight ? "#f0d870" : "#d4af37";

  const mark = (
    <svg
      viewBox="0 0 120 72"
      fill="none"
      aria-hidden="true"
      className={clsx(
        layout === "stacked" ? "w-24 h-14" : "w-14 h-9",
        "shrink-0 transition-transform duration-300 group-hover:scale-[1.03]",
        markClassName
      )}
    >
      <path
        d="M8 52 C15 43 19 38 25 39 C30 40 35 27 42 26 C46 25 49 29 52 26 C56 18 59 14 63 14 C67 14 71 19 76 26 C80 21 83 20 87 25 C91 30 95 34 99 32 C104 30 108 40 113 51"
        stroke={mainStroke}
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M63 14 C60 23 59 29 62 35 C57 31 53 33 48 39 M83 21.5 C81 28 82 33 85 38"
        stroke={mainStroke}
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 49.5 Q22 40 24 30.5"
        stroke={isLight ? "#f0d870" : "#1c3d31"}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M24 30.5 Q16.5 28.5 14.5 32 M24 30.5 Q17 23.5 18 20 M24 30.5 Q23 20 25 18 M24 30.5 Q30 21.5 31.5 20.5 M24 30.5 Q32 27 33 30.5"
        stroke={accentStroke}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8 52 Q35 47 55 49 C64 50 63 54.5 52 56.5 C42 58.5 46 63 62 61.5 C69 60.8 74 59.5 78.5 58.5 L78.5 49.5 M92.5 49.5 L92.5 58 Q103 57 113 51"
        stroke={mainStroke}
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M75 51.8 L85.5 43.5 L96 51.8 M90 47 L90 43.8 L93 43.8 L93 49.3"
        stroke={roofStroke}
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="83.5" y="50.5" width="4" height="4" rx="1" fill={windowFill} />
    </svg>
  );

  if (layout === "mark") {
    return mark;
  }

  return (
    <span
      className={clsx(
        "inline-flex items-center group select-none",
        layout === "stacked" ? "flex-col gap-1.5 text-center" : "gap-2.5",
        className
      )}
    >
      {mark}
      <span className="flex flex-col leading-tight">
        <span
          className={clsx(
            "font-sans font-extrabold uppercase tracking-[0.09em] transition-colors",
            layout === "stacked" ? "text-xl" : "text-[15px] sm:text-base",
            isLight ? "text-white" : "text-[#1c3d31]"
          )}
        >
          ThatSon <span className={isLight ? "text-[#f0d870]" : "text-[#b88924]"}>Trails</span>
        </span>
        {subtitle && (
          <span
            className={clsx(
              "text-xs uppercase tracking-[0.16em] font-semibold mt-0.5",
              isLight ? "text-white/70" : "text-[#6b7280]"
            )}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
