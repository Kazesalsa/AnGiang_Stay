"use client";

import React, { useEffect, useRef } from "react";
import type { ECharts, EChartsCoreOption } from "echarts";

interface EChartBoxProps {
  option: EChartsCoreOption;
  height?: number;
  className?: string;
  onChartClick?: (params: Record<string, unknown>) => void;
}

/**
 * Reusable Apache ECharts wrapper cho Next.js App Router (client-only, ResizeObserver,
 * hỗ trợ sự kiện click để Cross-filtering giữa các biểu đồ).
 */
export function EChartBox({
  option,
  height = 320,
  className = "",
  onChartClick,
}: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ECharts | null>(null);
  const clickHandlerRef = useRef(onChartClick);
  clickHandlerRef.current = onChartClick;

  useEffect(() => {
    let disposed = false;
    let resizeObserver: ResizeObserver | null = null;

    async function initChart() {
      const echarts = await import("echarts");
      if (disposed || !containerRef.current) return;

      const instance = echarts.init(containerRef.current, undefined, {
        renderer: "canvas",
      });
      chartRef.current = instance;
      instance.setOption(option, { notMerge: true });

      instance.on("click", (params: unknown) => {
        if (clickHandlerRef.current && params && typeof params === "object") {
          clickHandlerRef.current(params as Record<string, unknown>);
        }
      });

      resizeObserver = new ResizeObserver(() => {
        instance.resize();
      });
      resizeObserver.observe(containerRef.current);
    }

    initChart();

    return () => {
      disposed = true;
      if (resizeObserver) resizeObserver.disconnect();
      if (chartRef.current) {
        chartRef.current.dispose();
        chartRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.setOption(option, { notMerge: true });
    }
  }, [option]);

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className={`w-full ${className}`}
    />
  );
}
