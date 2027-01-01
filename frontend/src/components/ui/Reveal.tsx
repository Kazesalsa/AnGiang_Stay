"use client";

import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";

/**
 * Progressive-enhancement scroll reveal:
 * - SSR và lần render đầu tiên luôn hiển thị đủ (opacity-100) để Googlebot, crawler và LCP không bị ẩn.
 * - Sau khi mount trên trình duyệt, chỉ ẩn & tạo hiệu ứng trượt nhẹ cho các khối nằm dưới khung nhìn hiện tại.
 */
export function Reveal({
  children,
  className,
  index = 0,
}: {
  children: React.ReactNode;
  className?: string;
  index?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    // Chỉ áp dụng hiệu ứng xuất hiện cho phần tử đang nằm ngoài vùng nhìn thấy ban đầu
    const rect = node.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.96) return;

    setHidden(true);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setHidden(false);
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.06 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: hidden ? "0ms" : `${(index % 4) * 70}ms` }}
      className={clsx(
        "transition-all duration-[550ms] ease-out will-change-transform",
        hidden ? "opacity-0 translate-y-5" : "opacity-100 translate-y-0",
        className,
      )}
    >
      {children}
    </div>
  );
}
