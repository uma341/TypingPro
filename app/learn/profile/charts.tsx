"use client";

import { useEffect, useRef, useState } from "react";

/** One x position on a chart. `value` is null for a day with no data. */
export type ChartPoint = { label: string; short: string; value: number | null; detail?: string };

const HEIGHT = 240;
const PAD = { top: 16, right: 16, bottom: 30, left: 40 };

/** Width of the element, kept up to date as the page resizes. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A "nice" axis maximum and 4 evenly spaced ticks. */
function niceScale(max: number, fixedMax?: number) {
  if (fixedMax) return { top: fixedMax, ticks: [0, 0.25, 0.5, 0.75, 1].map((t) => t * fixedMax) };
  const raw = Math.max(max, 1) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  return { top: step * 4, ticks: [0, 1, 2, 3, 4].map((i) => i * step) };
}

/** Which x labels to print so they never collide. */
function labelEvery(count: number, plotWidth: number) {
  const fit = Math.max(2, Math.floor(plotWidth / 56));
  return Math.max(1, Math.ceil(count / fit));
}

type ChartProps = {
  points: ChartPoint[];
  unit: string;
  /** Fix the top of the axis, e.g. 100 for accuracy. */
  max?: number;
  /** Lowest value on the axis (accuracy reads better from 50%). */
  min?: number;
  label: string;
};

function Frame({
  width,
  scale,
  min,
  unit,
  points,
  hover,
  children,
}: {
  width: number;
  scale: { top: number; ticks: number[] };
  min: number;
  unit: string;
  points: ChartPoint[];
  hover: number | null;
  children: React.ReactNode;
}) {
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const every = labelEvery(points.length, plotW);
  const step = plotW / points.length;
  const ticks = scale.ticks.map((t) => min + (t / scale.top) * (scale.top - min));
  return (
    <>
      {ticks.map((tick) => {
        const y = PAD.top + plotH - ((tick - min) / (scale.top - min)) * plotH;
        return (
          <g key={tick}>
            <line className="chart-grid" x1={PAD.left} x2={width - PAD.right} y1={y} y2={y} />
            <text className="chart-axis" x={PAD.left - 8} y={y} textAnchor="end" dominantBaseline="middle">
              {Math.round(tick)}
              {unit === "%" ? "%" : ""}
            </text>
          </g>
        );
      })}
      {points.map((point, i) => {
        const last = points.length - 1;
        // Always label the last day; drop a regular label that would crowd it.
        const show = i === last || (i % every === 0 && last - i >= every);
        return show ? (
          <text
            key={point.label}
            className={`chart-axis${hover === i ? " is-hover" : ""}`}
            x={PAD.left + step * (i + 0.5)}
            y={HEIGHT - 8}
            textAnchor="middle"
          >
            {point.short}
          </text>
        ) : null;
      })}
      {children}
    </>
  );
}

function Tooltip({ point, unit, x, width }: { point: ChartPoint; unit: string; x: number; width: number }) {
  const left = Math.min(Math.max(x, 70), width - 70);
  return (
    <div className="chart-tooltip" style={{ left }} role="status">
      <strong>{point.label}</strong>
      <span>
        {point.value === null ? "No practice" : `${Math.round(point.value)} ${unit}`}
      </span>
      {point.detail && <small>{point.detail}</small>}
    </div>
  );
}

/** A single-series line. Days without data leave a gap in the line. */
export function LineChart({ points, unit, max, min = 0, label }: ChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const values = points.map((p) => p.value).filter((v): v is number => v !== null);
  const scale = niceScale(Math.max(...values, 0), max);
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const step = plotW / points.length;
  const x = (i: number) => PAD.left + step * (i + 0.5);
  const y = (v: number) => PAD.top + plotH - ((Math.max(v, min) - min) / (scale.top - min)) * plotH;

  // Split the line wherever a day has no data.
  const segments: string[] = [];
  let current = "";
  points.forEach((point, i) => {
    if (point.value === null) {
      if (current) segments.push(current);
      current = "";
      return;
    }
    current += `${current ? "L" : "M"}${x(i)},${y(point.value)}`;
  });
  if (current) segments.push(current);

  return (
    <div className="chart" ref={ref} onMouseLeave={() => setHover(null)}>
      <svg width={width} height={HEIGHT} role="img" aria-label={label}>
        <Frame width={width} scale={scale} min={min} unit={unit} points={points} hover={hover}>
          {hover !== null && (
            <line className="chart-crosshair" x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} />
          )}
          {segments.map((d) => (
            <path key={d} className="chart-line" d={d} />
          ))}
          {points.map((point, i) =>
            point.value === null ? null : (
              <circle
                key={point.label}
                className={`chart-dot${hover === i ? " is-hover" : ""}`}
                cx={x(i)}
                cy={y(point.value)}
                r={hover === i ? 6 : 4}
              />
            ),
          )}
          {points.map((point, i) => (
            <rect
              key={point.label}
              className="chart-hit"
              x={PAD.left + step * i}
              y={PAD.top}
              width={step}
              height={plotH}
              onMouseEnter={() => setHover(i)}
            />
          ))}
        </Frame>
      </svg>
      {hover !== null && <Tooltip point={points[hover]} unit={unit} x={x(hover)} width={width} />}
    </div>
  );
}

/** Single-series columns with rounded tops, anchored on the baseline. */
export function BarChart({ points, unit, label }: ChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const scale = niceScale(Math.max(...points.map((p) => p.value ?? 0), 0));
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const step = plotW / points.length;
  const gap = Math.max(2, step * 0.25);
  const barW = Math.max(2, step - gap);
  const baseline = PAD.top + plotH;

  return (
    <div className="chart" ref={ref} onMouseLeave={() => setHover(null)}>
      <svg width={width} height={HEIGHT} role="img" aria-label={label}>
        <Frame width={width} scale={scale} min={0} unit={unit} points={points} hover={hover}>
          {points.map((point, i) => {
            const h = ((point.value ?? 0) / scale.top) * plotH;
            if (h <= 0) return null;
            const left = PAD.left + step * i + gap / 2;
            const r = Math.min(4, barW / 2, h);
            // Rounded top corners only; the bottom sits flat on the baseline.
            const d = `M${left},${baseline}V${baseline - h + r}Q${left},${baseline - h} ${left + r},${baseline - h}H${left + barW - r}Q${left + barW},${baseline - h} ${left + barW},${baseline - h + r}V${baseline}Z`;
            return <path key={point.label} className={`chart-bar${hover === i ? " is-hover" : ""}`} d={d} />;
          })}
          <line className="chart-baseline" x1={PAD.left} x2={width - PAD.right} y1={baseline} y2={baseline} />
          {points.map((point, i) => (
            <rect
              key={point.label}
              className="chart-hit"
              x={PAD.left + step * i}
              y={PAD.top}
              width={step}
              height={plotH}
              onMouseEnter={() => setHover(i)}
            />
          ))}
        </Frame>
      </svg>
      {hover !== null && (
        <Tooltip point={points[hover]} unit={unit} x={PAD.left + step * (hover + 0.5)} width={width} />
      )}
    </div>
  );
}
