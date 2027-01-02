import React from "react";
import Image from "next/image";
import clsx from "clsx";

interface BrandLogoProps {
  variant?: "dark" | "light";
  layout?: "horizontal" | "stacked" | "mark";
  subtitle?: string;
  eager?: boolean;
  className?: string;
  markClassName?: string;
}

export function BrandLogo({
  variant = "dark",
  layout = "horizontal",
  subtitle,
  eager = false,
  className,
  markClassName,
}: BrandLogoProps) {
  const isLight = variant === "light";
  const sizeClass =
    layout === "stacked"
      ? "h-14 sm:h-16 w-auto"
      : layout === "mark" || subtitle
        ? "h-9 w-auto"
        : "h-10 sm:h-11 w-auto";
  const sizes =
    layout === "stacked" ? "(max-width: 640px) 140px, 160px" : "(max-width: 640px) 110px, 130px";

  const logoImg = (
    <Image
      src={isLight ? "/logo-light.png" : "/logo-dark.png"}
      alt="ThatSon Trails"
      width={243}
      height={100}
      sizes={sizes}
      quality={85}
      loading={eager ? "eager" : "lazy"}
      draggable={false}
      className={clsx(
        sizeClass,
        "shrink-0 select-none transition-transform duration-300 group-hover:scale-[1.03]",
        isLight && "drop-shadow-[0_1px_4px_rgba(0,0,0,0.35)]",
        markClassName,
      )}
    />
  );

  if (layout === "mark") return logoImg;

  return (
    <span
      className={clsx(
        "inline-flex flex-col group select-none",
        layout === "stacked"
          ? "items-center gap-1.5 text-center"
          : subtitle
            ? "items-start gap-1"
            : "items-center",
        className,
      )}
    >
      {logoImg}
      {subtitle && (
        <span
          className={clsx(
            "text-[11px] uppercase tracking-[0.16em] font-semibold leading-none",
            isLight ? "text-white/80" : "text-[#4b5563]",
          )}
        >
          {subtitle}
        </span>
      )}
    </span>
  );
}
