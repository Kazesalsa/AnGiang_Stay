"use client";

import React, { useEffect, useRef } from "react";
import type { ECharts, EChartsCoreOption } from "echarts";

/** Apache ECharts wrapper (client-only, ResizeObserver, click → cross-filter). */
export function EChartBox({
  option,
  height = 320,
  onChartClick,
}: {
  option: EChartsCoreOption;
  height?: number;
  onChartClick?: (params: Record<string, unknown>) => void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const chart = useRef<ECharts | null>(null);
  const refs = useRef({ option, onChartClick });
  refs.current = { option, onChartClick };

  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | null = null;
    import("echarts").then((echarts) => {
      if (disposed || !box.current) return;
      const inst = echarts.init(box.current, undefined, { renderer: "canvas" });
      chart.current = inst;
      inst.setOption(refs.current.option, { notMerge: true });
      inst.on("click", (p: unknown) => {
        if (p && typeof p === "object") refs.current.onChartClick?.(p as Record<string, unknown>);
      });
      observer = new ResizeObserver(() => inst.resize());
      observer.observe(box.current);
    });
    return () => {
      disposed = true;
      observer?.disconnect();
      chart.current?.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    chart.current?.setOption(option, { notMerge: true });
  }, [option]);
  return <div ref={box} style={{ height }} className="w-full" />;
}
