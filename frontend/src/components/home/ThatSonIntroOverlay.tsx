"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

type Stop = [number, string, number?];
const V = { x1: "0%", y1: "0%", x2: "0%", y2: "100%" };
const GRADS: [string, boolean, Record<string, string>, Stop[]][] = [
  [
    "ag-sun-halo",
    true,
    { cx: "50%", cy: "50%", r: "50%" },
    [
      [0, "#fff7d1", 0.62],
      [32, "#f0d870", 0.28],
      [64, "#d4af37", 0.07],
      [100, "#d4af37", 0],
    ],
  ],
  [
    "ag-sun-disc",
    true,
    { cx: "50%", cy: "45%", r: "52%" },
    [
      [0, "#fff9de"],
      [58, "#f3dc7a"],
      [100, "#d4af37"],
    ],
  ],
  [
    "ag-dawn-rim",
    false,
    { x1: "0%", y1: "0%", x2: "100%", y2: "0%" },
    [
      [0, "#d4af37", 0.06],
      [35, "#f0d870", 0.62],
      [50, "#fff6cc", 0.95],
      [65, "#f0d870", 0.62],
      [100, "#d4af37", 0.06],
    ],
  ],
  [
    "ag-valley-mist",
    false,
    V,
    [
      [0, "#f6efe2", 0.26],
      [100, "#122a21", 0],
    ],
  ],
  [
    "ag-cloud-bank",
    false,
    V,
    [
      [0, "#faf4e8", 0.46],
      [55, "#e6decb", 0.24],
      [100, "#122a21", 0],
    ],
  ],
];
const TRA_SU_FLOCK = [
  [390, 162, 1.12, 0],
  [354, 180, 0.96, 90],
  [424, 176, 0.94, 140],
  [320, 198, 0.84, 210],
  [458, 192, 0.82, 260],
  [290, 214, 0.72, 320],
  [490, 208, 0.7, 370],
];
const PALMYRA_TREES = [
  [172, 618, 84, -6, 1.05],
  [214, 626, 66, 5, 0.88],
  [248, 632, 52, -3, 0.74],
  [1184, 612, 90, 7, 1.1],
  [1230, 623, 70, -5, 0.9],
  [1266, 630, 54, 4, 0.76],
];
const FRONDS = [
  [-19, -5],
  [-14, -15],
  [-4, -19],
  [5, -19],
  [15, -14],
  [19, -4],
  [-16, 4],
  [16, 5],
];
interface Layer {
  delay: number;
  d: string;
  fill: string;
  fillOpacity?: number;
  mist?: boolean;
  rim?: { d: string; width: number; opacity?: number };
}
const RIDGES: Layer[] = [
  {
    delay: 40,
    d: "M0,498 L145,442 L292,476 L462,402 L615,454 L795,392 L962,450 L1138,408 L1312,460 L1440,430 L1440,720 L0,720 Z",
    fill: "#2a4f3e",
    fillOpacity: 0.64,
  },
  {
    delay: 100,
    d: "M0,528 L195,434 L375,492 L540,440 L720,504 L1440,510 L1440,720 L0,720 Z",
    fill: "#234435",
    fillOpacity: 0.84,
  },
  {
    delay: 150,
    d: "M520,518 L760,446 L955,404 L1145,470 L1320,422 L1440,466 L1440,720 L520,720 Z",
    fill: "#1f3e30",
    fillOpacity: 0.9,
  },
  {
    delay: 200,
    d: "M80,586 L350,470 L525,496 L720,360 L905,486 L1085,452 L1360,578 L1440,590 L1440,720 L0,720 L0,595 Z",
    fill: "#173428",
    rim: { d: "M350,470 L525,496 L720,360 L905,486 L1085,452", width: 2.6 },
  },
  {
    delay: 270,
    d: "M0,558 L235,484 L455,546 L675,516 L875,554 L1115,480 L1330,534 L1440,516 L1440,720 L0,720 Z",
    fill: "#122a20",
    mist: true,
    rim: { d: "M120,520 L235,484 L455,546 M945,534 L1115,480 L1330,534", width: 1.6, opacity: 0.7 },
  },
];
const FOREGROUND =
  "M0,612 C210,592 380,624 595,632 C825,640 1065,594 1285,606 C1355,610 1405,618 1440,624 L1440,720 L0,720 Z";
const CLOUDS = [
  [
    "ag-intro-cloud-left",
    "M-140,522 C20,482 170,492 295,526 C420,488 575,500 690,548 C760,576 785,634 720,662 L-140,662 Z",
    "M-100,566 C65,534 220,542 355,570 C470,544 590,556 665,594 L-100,660 Z",
  ],
  [
    "ag-intro-cloud-right",
    "M1580,518 C1410,480 1265,494 1135,530 C1005,492 850,502 740,552 C675,580 655,636 720,662 L1580,662 Z",
    "M1540,564 C1380,532 1225,542 1095,572 C975,546 855,558 775,596 L1540,660 Z",
  ],
];
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const Ridge = ({ delay, children }: { delay: number; children: React.ReactNode }) => (
  <g className="ag-intro-ridge" style={{ animationDelay: `${delay}ms` }}>
    {children}
  </g>
);
const stroke = { fill: "none", stroke: "#091711", strokeLinecap: "round" } as const;

export function ThatSonIntroOverlay({ open, onFinish }: { open: boolean; onFinish: () => void }) {
  const [exiting, setExiting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);

  const triggerExit = useCallback(
    (fast = false) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setExiting(true);
      exitTimerRef.current = window.setTimeout(onFinish, fast ? 260 : 620);
    },
    [onFinish],
  );

  useEffect(() => {
    finishedRef.current = false;
    setExiting(false);
    if (!open) return;
    const reduced = reducedMotion();
    const autoTimer = window.setTimeout(() => triggerExit(reduced), reduced ? 1000 : 3600);
    const onKeyDown = (e: KeyboardEvent) =>
      ["Escape", "Enter", " "].includes(e.key) && triggerExit(true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(autoTimer);
      window.clearTimeout(exitTimerRef.current ?? undefined);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, triggerExit]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = open && !reducedMotion() ? canvas?.getContext("2d") : null;
    if (!canvas || !ctx) return;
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
      y: 0.18 + ((i * 73.1) % 68) / 100,
      r: 1.2 + (i % 3) * 0.75,
      vx: (i % 2 === 0 ? 1 : -1) * (0.08 + (i % 4) * 0.03),
      vy: -(0.14 + (i % 5) * 0.04),
      alpha: 0.24 + (i % 4) * 0.14,
    }));
    let rafId = 0;
    const draw = () => {
      const [w, h] = [window.innerWidth, window.innerHeight];
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.x += p.vx / w;
        p.y += p.vy / h;
        if (p.y < 0.1) p.y = 0.86;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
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
      className={`fixed inset-0 z-[120] overflow-hidden select-none transition-all ${exiting ? "opacity-0 scale-[1.05] pointer-events-none duration-500 ease-out" : "opacity-100 scale-100 duration-300"}`}
      style={{
        background: "linear-gradient(180deg, #07130e 0%, #0e231a 38%, #1c3a2c 70%, #334833 100%)",
      }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 720"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          {GRADS.map(([id, radial, attrs, stops]) => {
            const Grad = radial ? "radialGradient" : "linearGradient";
            return (
              <Grad key={id} id={id} {...attrs}>
                {stops.map(([o, color, op]) => (
                  <stop key={o} offset={`${o}%`} stopColor={color} stopOpacity={op} />
                ))}
              </Grad>
            );
          })}
        </defs>
        <Ridge delay={0}>
          <circle cx="720" cy="368" r="245" fill="url(#ag-sun-halo)" />
          <circle cx="720" cy="368" r="62" fill="url(#ag-sun-disc)" />
        </Ridge>
        <g className="ag-intro-flock">
          {TRA_SU_FLOCK.map(([x, y, scale, delay]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
              <path
                d="M -14 2 Q -6 -8 0 -1 Q 6 -8 14 2 Q 6 -3 0 1 Q -6 -3 -14 2 Z"
                fill="#fff6d6"
                fillOpacity="0.92"
                className="ag-intro-wing"
                style={{ animationDelay: `${delay}ms` }}
              />
            </g>
          ))}
        </g>
        {RIDGES.map((r) => (
          <React.Fragment key={r.delay}>
            {r.mist && <ellipse cx="720" cy="540" rx="700" ry="58" fill="url(#ag-valley-mist)" />}
            <Ridge delay={r.delay}>
              <path d={r.d} fill={r.fill} fillOpacity={r.fillOpacity} />
              {r.rim && (
                <path
                  d={r.rim.d}
                  fill="none"
                  stroke="url(#ag-dawn-rim)"
                  strokeWidth={r.rim.width}
                  strokeOpacity={r.rim.opacity}
                  strokeLinecap="round"
                />
              )}
            </Ridge>
          </React.Fragment>
        ))}
        {CLOUDS.map(([cls, ...paths]) => (
          <g key={cls} className={cls}>
            {paths.map((d) => (
              <path key={d} d={d} fill="url(#ag-cloud-bank)" />
            ))}
          </g>
        ))}
        <Ridge delay={340}>
          <path d={FOREGROUND} fill="#091711" />
          {PALMYRA_TREES.map(([x, baseY, height, lean, s]) => {
            const [topX, topY] = [x + lean, baseY - height];
            return (
              <g key={x}>
                <path
                  d={`M ${x} ${baseY} Q ${x + lean * 0.45} ${baseY - height * 0.52} ${topX} ${topY}`}
                  strokeWidth={3.5 * s}
                  {...stroke}
                />
                {FRONDS.map(([dx, dy]) => (
                  <path
                    key={`${dx},${dy}`}
                    d={`M ${topX} ${topY} Q ${topX + dx * 0.6 * s} ${topY + (dy - 4) * 0.6 * s} ${topX + dx * s} ${topY + dy * s}`}
                    strokeWidth={2.2 * s}
                    {...stroke}
                  />
                ))}
              </g>
            );
          })}
        </Ridge>
      </svg>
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
