"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

interface ThatSonIntroOverlayProps {
  open: boolean;
  onFinish: () => void;
}

// Đội hình 7 cánh chim Trà Sư sải cánh trên bầu trời bình minh
const TRA_SU_FLOCK = [
  { x: 390, y: 162, scale: 1.12, delay: "0ms" },
  { x: 354, y: 180, scale: 0.96, delay: "90ms" },
  { x: 424, y: 176, scale: 0.94, delay: "140ms" },
  { x: 320, y: 198, scale: 0.84, delay: "210ms" },
  { x: 458, y: 192, scale: 0.82, delay: "260ms" },
  { x: 290, y: 214, scale: 0.72, delay: "320ms" },
  { x: 490, y: 208, scale: 0.7, delay: "370ms" },
];

// Hàng cây Thốt Nốt đặc trưng vùng Tri Tôn — Tịnh Biên trên triền đồi tiền cảnh
const PALMYRA_TREES = [
  { x: 172, baseY: 618, height: 84, lean: -6, scale: 1.05 },
  { x: 214, baseY: 626, height: 66, lean: 5, scale: 0.88 },
  { x: 248, baseY: 632, height: 52, lean: -3, scale: 0.74 },
  { x: 1184, baseY: 612, height: 90, lean: 7, scale: 1.1 },
  { x: 1230, baseY: 623, height: 70, lean: -5, scale: 0.9 },
  { x: 1266, baseY: 630, height: 54, lean: 4, scale: 0.76 },
];

export function ThatSonIntroOverlay({ open, onFinish }: ThatSonIntroOverlayProps) {
  const [exiting, setExiting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);

  const triggerExit = useCallback(
    (fast = false) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setExiting(true);
      const waitMs = fast ? 260 : 620;
      exitTimerRef.current = window.setTimeout(() => {
        onFinish();
      }, waitMs);
    },
    [onFinish]
  );

  useEffect(() => {
    if (!open) {
      setExiting(false);
      finishedRef.current = false;
      return;
    }

    finishedRef.current = false;
    setExiting(false);

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const autoTimer = window.setTimeout(
      () => triggerExit(reduced),
      reduced ? 1000 : 3600
    );

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        triggerExit(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(autoTimer);
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, triggerExit]);

  // Canvas 2D hạt sương nắng ban mai nhẹ nhàng (tự hủy hoàn toàn khi đóng Intro)
  useEffect(() => {
    if (!open) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const particles = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 137.5) % 100) / 100,
      y: 0.18 + (((i * 73.1) % 68) / 100),
      r: 1.2 + (i % 3) * 0.75,
      vx: (i % 2 === 0 ? 1 : -1) * (0.08 + (i % 4) * 0.03),
      vy: -(0.14 + (i % 5) * 0.04),
      alpha: 0.24 + (i % 4) * 0.14,
    }));

    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.x += p.vx / w;
        p.y += p.vy / h;
        if (p.y < 0.1) p.y = 0.86;

        const px = p.x * w;
        const py = p.y * h;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(240, 216, 112, ${p.alpha})`;
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      id="thatson-dawn-intro"
      role="dialog"
      aria-label="Mở màn Bình minh Thất Sơn"
      className={`fixed inset-0 z-[120] overflow-hidden select-none transition-all ${
        exiting
          ? "opacity-0 scale-[1.05] pointer-events-none duration-500 ease-out"
          : "opacity-100 scale-100 duration-300"
      }`}
      style={{
        background:
          "linear-gradient(180deg, #07130e 0%, #0e231a 38%, #1c3a2c 70%, #334833 100%)",
      }}
    >
      {/* Hạt nắng sương sớm Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Toàn cảnh Mặt trời bình minh + 7 dãy núi Thất Sơn + Đàn chim Trà Sư + Biển Mây + Cây Thốt Nốt */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 720"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          <radialGradient id="ag-sun-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff7d1" stopOpacity="0.62" />
            <stop offset="32%" stopColor="#f0d870" stopOpacity="0.28" />
            <stop offset="64%" stopColor="#d4af37" stopOpacity="0.07" />
            <stop offset="100%" stopColor="#d4af37" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="ag-sun-disc" cx="50%" cy="45%" r="52%">
            <stop offset="0%" stopColor="#fff9de" />
            <stop offset="58%" stopColor="#f3dc7a" />
            <stop offset="100%" stopColor="#d4af37" />
          </radialGradient>

          <linearGradient id="ag-dawn-rim" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#d4af37" stopOpacity="0.06" />
            <stop offset="35%" stopColor="#f0d870" stopOpacity="0.62" />
            <stop offset="50%" stopColor="#fff6cc" stopOpacity="0.95" />
            <stop offset="65%" stopColor="#f0d870" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#d4af37" stopOpacity="0.06" />
          </linearGradient>

          <linearGradient id="ag-valley-mist" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f6efe2" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#122a21" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="ag-cloud-bank" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#faf4e8" stopOpacity="0.46" />
            <stop offset="55%" stopColor="#e6decb" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#122a21" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Mặt trời bình minh nhô lên ngay phía sau đỉnh Thiên Cấm Sơn (x=720, y=370) */}
        <g className="ag-intro-ridge" style={{ animationDelay: "0ms" }}>
          <circle cx="720" cy="368" r="245" fill="url(#ag-sun-halo)" />
          <circle cx="720" cy="368" r="62" fill="url(#ag-sun-disc)" />
        </g>

        {/* Đàn chim trời Trà Sư sải cánh qua bầu trời bình minh */}
        <g className="ag-intro-flock">
          {TRA_SU_FLOCK.map((b, i) => (
            <g
              key={i}
              transform={`translate(${b.x} ${b.y}) scale(${b.scale})`}
            >
              <path
                d="M -14 2 Q -6 -8 0 -1 Q 6 -8 14 2 Q 6 -3 0 1 Q -6 -3 -14 2 Z"
                fill="#fff6d6"
                fillOpacity="0.92"
                className="ag-intro-wing"
                style={{ animationDelay: b.delay }}
              />
            </g>
          ))}
        </g>

        {/* Đỉnh 1 & 2 (Ngũ Hồ Sơn & Thủy Đài Sơn — xa nhất trong sương mờ) */}
        <path
          d="M0,498 L145,442 L292,476 L462,402 L615,454 L795,392 L962,450 L1138,408 L1312,460 L1440,430 L1440,720 L0,720 Z"
          fill="#2a4f3e"
          fillOpacity="0.64"
          className="ag-intro-ridge"
          style={{ animationDelay: "40ms" }}
        />

        {/* Đỉnh 3 (Liên Hoa Sơn — lớp núi xa bên trái) */}
        <path
          d="M0,528 L195,434 L375,492 L540,440 L720,504 L1440,510 L1440,720 L0,720 Z"
          fill="#234435"
          fillOpacity="0.84"
          className="ag-intro-ridge"
          style={{ animationDelay: "100ms" }}
        />

        {/* Đỉnh 4 (Phụng Hoàng Sơn — lớp núi xa bên phải) */}
        <path
          d="M520,518 L760,446 L955,404 L1145,470 L1320,422 L1440,466 L1440,720 L520,720 Z"
          fill="#1f3e30"
          fillOpacity="0.9"
          className="ag-intro-ridge"
          style={{ animationDelay: "150ms" }}
        />

        {/* Đỉnh 5 — Thiên Cấm Sơn (Nóc nhà miền Tây ở trung tâm đón mặt trời mọc ngay đỉnh) */}
        <g className="ag-intro-ridge" style={{ animationDelay: "200ms" }}>
          <path
            d="M80,586 L350,470 L525,496 L720,360 L905,486 L1085,452 L1360,578 L1440,590 L1440,720 L0,720 L0,595 Z"
            fill="#173428"
          />
          <path
            d="M350,470 L525,496 L720,360 L905,486 L1085,452"
            fill="none"
            stroke="url(#ag-dawn-rim)"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>

        {/* Làn sương thung lũng giăng ngang chân Núi Cấm */}
        <ellipse
          cx="720"
          cy="540"
          rx="700"
          ry="58"
          fill="url(#ag-valley-mist)"
        />

        {/* Đỉnh 6 (Anh Vũ Sơn & Ngọa Long Sơn — hai triền núi trung cảnh ôm thung lũng) */}
        <g className="ag-intro-ridge" style={{ animationDelay: "270ms" }}>
          <path
            d="M0,558 L235,484 L455,546 L675,516 L875,554 L1115,480 L1330,534 L1440,516 L1440,720 L0,720 Z"
            fill="#122a20"
          />
          <path
            d="M120,520 L235,484 L455,546 M945,534 L1115,480 L1330,534"
            fill="none"
            stroke="url(#ag-dawn-rim)"
            strokeWidth="1.6"
            strokeOpacity="0.7"
          />
        </g>

        {/* Biển mây bồng bềnh rẽ lối sang trái */}
        <g className="ag-intro-cloud-left">
          <path
            d="M-140,522 C20,482 170,492 295,526 C420,488 575,500 690,548 C760,576 785,634 720,662 L-140,662 Z"
            fill="url(#ag-cloud-bank)"
          />
          <path
            d="M-100,566 C65,534 220,542 355,570 C470,544 590,556 665,594 L-100,660 Z"
            fill="url(#ag-cloud-bank)"
          />
        </g>

        {/* Biển mây bồng bềnh rẽ lối sang phải */}
        <g className="ag-intro-cloud-right">
          <path
            d="M1580,518 C1410,480 1265,494 1135,530 C1005,492 850,502 740,552 C675,580 655,636 720,662 L1580,662 Z"
            fill="url(#ag-cloud-bank)"
          />
          <path
            d="M1540,564 C1380,532 1225,542 1095,572 C975,546 855,558 775,596 L1540,660 Z"
            fill="url(#ag-cloud-bank)"
          />
        </g>

        {/* Đỉnh 7 — Triền đồi & cánh đồng tiền cảnh cùng hàng cây Thốt Nốt An Giang */}
        <g className="ag-intro-ridge" style={{ animationDelay: "340ms" }}>
          <path
            d="M0,612 C210,592 380,624 595,632 C825,640 1065,594 1285,606 C1355,610 1405,618 1440,624 L1440,720 L0,720 Z"
            fill="#091711"
          />

          {/* Bóng hàng cây Thốt Nốt đặc trưng Bảy Núi */}
          {PALMYRA_TREES.map((tree, idx) => {
            const topX = tree.x + tree.lean;
            const topY = tree.baseY - tree.height;
            return (
              <g key={idx}>
                <path
                  d={`M ${tree.x} ${tree.baseY} Q ${tree.x + tree.lean * 0.45} ${
                    tree.baseY - tree.height * 0.52
                  } ${topX} ${topY}`}
                  stroke="#091711"
                  strokeWidth={3.5 * tree.scale}
                  strokeLinecap="round"
                  fill="none"
                />
                {[
                  [-19, -5],
                  [-14, -15],
                  [-4, -19],
                  [5, -19],
                  [15, -14],
                  [19, -4],
                  [-16, 4],
                  [16, 5],
                ].map(([dx, dy], fIdx) => (
                  <path
                    key={fIdx}
                    d={`M ${topX} ${topY} Q ${topX + dx * 0.6 * tree.scale} ${
                      topY + (dy - 4) * 0.6 * tree.scale
                    } ${topX + dx * tree.scale} ${topY + dy * tree.scale}`}
                    stroke="#091711"
                    strokeWidth={2.2 * tree.scale}
                    strokeLinecap="round"
                    fill="none"
                  />
                ))}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Tiêu đề thương hiệu đặt trên vùng trời quang phía trên đỉnh Thiên Cấm Sơn (độ tương phản AAA) */}
      <div className="relative z-10 h-full flex flex-col items-center justify-start pt-[13vh] sm:pt-[14vh] px-4 text-center pointer-events-none">
        <div className="ag-intro-title space-y-3 max-w-xl">
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[#091913]/80 border border-[#f0d870]/45 shadow-lg backdrop-blur-md text-xs font-semibold tracking-wider text-[#f0d870] uppercase">
            <span>Bình Minh Miền Bảy Núi • An Giang</span>
          </div>

          <h2 className="font-serif text-4xl sm:text-6xl font-bold text-white tracking-tight drop-shadow-[0_6px_28px_rgba(0,0,0,0.65)]">
            ThatSon <span className="italic text-[#f0d870]">Trails</span>
          </h2>

          <p className="text-sm sm:text-base text-white/90 font-medium drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)]">
            Chạm mây Thiên Cấm Sơn — Nghỉ dưỡng giữa lòng Thất Sơn
          </p>
        </div>
      </div>

      {/* Nút Bỏ qua tức thì ở góc trên bên phải */}
      <button
        type="button"
        id="thatson-intro-skip"
        onClick={() => triggerExit(true)}
        className="absolute top-5 right-5 sm:top-7 sm:right-8 z-20 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black/40 hover:bg-[#d4af37] text-white hover:text-[#122a21] border border-white/25 hover:border-[#d4af37] backdrop-blur-md text-xs font-semibold transition-colors cursor-pointer"
      >
        <span>Bỏ qua</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
