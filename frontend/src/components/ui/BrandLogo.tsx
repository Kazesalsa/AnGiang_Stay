import React from "react";
import clsx from "clsx";

interface BrandLogoProps {
  variant?: "dark" | "light";
  layout?: "horizontal" | "stacked" | "mark";
  subtitle?: string;
  className?: string;
  markClassName?: string;
}

/** Biểu tượng hình học tối giản: huy hiệu bo góc + dãy Thất Sơn + mặt trời vàng + lối mòn. */
export function BrandLogo({
  variant = "dark",
  layout = "horizontal",
  subtitle,
  className,
  markClassName,
}: BrandLogoProps) {
  const isLight = variant === "light";
  const [badge, peaks, sun] = isLight
    ? ["#f4efeb", "#1c3d31", "#b88924"]
    : ["#1c3d31", "#f4efeb", "#d4af37"];
  const mark = (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={clsx(
        layout === "stacked" ? "w-14 h-14" : "w-10 h-10",
        "shrink-0 transition-transform duration-300 group-hover:scale-[1.04]",
        markClassName,
      )}
    >
      <rect width="48" height="48" rx="12" fill={badge} />
      <circle cx="34" cy="15" r="4" fill={sun} />
      <path
        d="M7 36 19 16l7 11 5-6 10 15Z"
        fill={peaks}
        stroke={peaks}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M10 42h28"
        stroke={sun}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="0.1 5.2"
      />
    </svg>
  );
  if (layout === "mark") return mark;
  return (
    <span
      className={clsx(
        "inline-flex items-center group select-none",
        layout === "stacked" ? "flex-col gap-2 text-center" : "gap-2.5",
        className,
      )}
    >
      {mark}
      <span className="flex flex-col leading-tight">
        <span
          className={clsx(
            "font-sans font-extrabold uppercase tracking-[0.09em] transition-colors",
            layout === "stacked" ? "text-xl" : "text-[15px] sm:text-base",
            isLight ? "text-white" : "text-[#1c3d31]",
          )}
        >
          ThatSon <span className={isLight ? "text-[#f0d870]" : "text-[#b88924]"}>Trails</span>
        </span>
        {subtitle && (
          <span
            className={clsx(
              "text-xs uppercase tracking-[0.16em] font-semibold mt-0.5",
              isLight ? "text-white/70" : "text-[#6b7280]",
            )}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
