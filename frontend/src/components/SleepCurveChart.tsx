"use client";

import { useState } from "react";
import type { SleepCurvePoint } from "@/lib/sleep";
import styles from "./SleepView.module.css";

type Props = {
  points: SleepCurvePoint[];
  initialTempC: number;
  peakSetpointC: number;
};

export default function SleepCurveChart({
  points,
  initialTempC,
  peakSetpointC,
}: Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  if (points.length === 0) return null;

  const width = 580;
  const height = 164;
  const padLeft = 32;
  const padRight = 36;
  const padTop = 22;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const minY = Math.max(16, Math.min(initialTempC, 18) - 1);
  const maxY = Math.min(29, Math.max(peakSetpointC, 26) + 1);
  const spanY = Math.max(2, maxY - minY);

  const minPwr = 45;
  const maxPwr = 105;
  const spanPwr = maxPwr - minPwr;

  const getX = (idx: number) =>
    points.length === 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (points.length - 1)) * plotW;

  const getTempY = (temp: number) =>
    padTop + ((maxY - temp) / spanY) * plotH;

  const getPowerY = (pwr: number) =>
    padTop + ((maxPwr - pwr) / spanPwr) * plotH;

  const coords = points.map((pt, idx) => ({
    x: getX(idx),
    tempY: getTempY(pt.smooth_temp_c),
    powerY: getPowerY(pt.power_pct),
    pt,
    idx,
  }));

  const tempLinePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.tempY.toFixed(1)}`)
    .join(" ");

  const powerLinePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.powerY.toFixed(1)}`)
    .join(" ");

  const tempAreaPath = `${tempLinePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - padBottom).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padBottom).toFixed(1)} Z`;

  const activeIdx =
    selectedIndex !== null && selectedIndex < coords.length
      ? selectedIndex
      : Math.floor(coords.length / 2);
  const active = coords[activeIdx];

  const yTicks: number[] = [];
  for (let t = Math.ceil(minY); t <= Math.floor(maxY); t += 2) {
    yTicks.push(t);
  }

  return (
    <div className={styles.chartBlock}>
      <div className={styles.chartMetaRow}>
        <div className={styles.chartLegend}>
          <span className={styles.legendEntry}>
            <i className={styles.legendSolid} aria-hidden="true" />
            Suhu (°C)
          </span>
          <span className={styles.legendEntry}>
            <i className={styles.legendDashed} aria-hidden="true" />
            Beban daya (%)
          </span>
        </div>
        <span className={styles.chartReadout} aria-live="polite">
          {active.pt.time_label} · <strong>{active.pt.target_setpoint}°C</strong> ·{" "}
          {Math.round(active.pt.power_pct)}% ({active.pt.estimated_watts} W)
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={styles.svg}
        role="img"
        aria-label={`Kurva kenaikan suhu dari ${initialTempC} ke ${peakSetpointC} derajat dan peluruhan daya AC`}
      >
        <defs>
          <linearGradient id="sleepMinimalFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.14" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((val) => {
          const y = getTempY(val);
          return (
            <g key={val}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--rule)"
                strokeWidth="1"
              />
              <text
                x={padLeft - 6}
                y={y + 3.5}
                textAnchor="end"
                className={styles.axisLabel}
              >
                {val}°
              </text>
            </g>
          );
        })}

        {[100, 75, 50].map((pct) => {
          const y = getPowerY(pct);
          return (
            <text
              key={pct}
              x={width - padRight + 6}
              y={y + 3.5}
              textAnchor="start"
              className={styles.axisLabel}
            >
              {pct}%
            </text>
          );
        })}

        <path d={tempAreaPath} fill="url(#sleepMinimalFill)" />
        <path
          d={powerLinePath}
          fill="none"
          stroke="var(--text-secondary)"
          strokeOpacity="0.7"
          strokeDasharray="5 4"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <path
          d={tempLinePath}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <line
          x1={active.x}
          y1={padTop}
          x2={active.x}
          y2={height - padBottom}
          stroke="var(--accent)"
          strokeOpacity="0.28"
          strokeWidth="1"
        />

        {coords.map((c) => {
          const isActive = c.idx === activeIdx;
          const showXTick =
            points.length <= 8 ||
            c.idx === 0 ||
            c.idx === points.length - 1 ||
            c.idx % 2 === 0;
          return (
            <g
              key={c.pt.offset_minutes}
              className={styles.chartPointGroup}
              onClick={() => setSelectedIndex(c.idx)}
              onMouseEnter={() => setSelectedIndex(c.idx)}
            >
              <circle cx={c.x} cy={c.tempY} r={16} fill="transparent" />
              <circle
                cx={c.x}
                cy={c.powerY}
                r={isActive ? 3.5 : 2}
                fill="var(--text-secondary)"
                fillOpacity={isActive ? 1 : 0.65}
              />
              <circle
                cx={c.x}
                cy={c.tempY}
                r={isActive ? 5 : 3}
                fill={isActive ? "var(--accent)" : "var(--bg)"}
                stroke="var(--accent)"
                strokeWidth={isActive ? 2.5 : 1.75}
              />
              {isActive && (
                <text
                  x={c.x}
                  y={Math.max(12, c.tempY - 9)}
                  textAnchor="middle"
                  className={styles.pointValueLabel}
                >
                  {c.pt.target_setpoint}°C
                </text>
              )}
              {showXTick && (
                <text
                  x={c.x}
                  y={height - 7}
                  textAnchor="middle"
                  className={styles.axisLabel}
                >
                  {c.pt.time_label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
