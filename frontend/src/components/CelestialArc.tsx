"use client";

import { useSyncExternalStore } from "react";
import { classifyWeatherCode, describeWeatherCode } from "@/lib/weather";
import styles from "./CelestialArc.module.css";

type CelestialArcProps = {
  weatherCode: number;
  isDay: boolean;
  sunrise: string;
  sunset: string;
  observedAt?: string;
};

function parseHHMM(raw: string, fallbackMinutes: number): number {
  const parts = raw.replace(":", ".").split(".");
  if (parts.length !== 2) return fallbackMinutes;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallbackMinutes;
  return h * 60 + m;
}

function getWibNowMinutes(): number {
  const wibMs = Date.now() + 7 * 60 * 60 * 1000;
  const d = new Date(wibMs);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

function formatHHMM(minutes: number): string {
  const wrapped = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = String(Math.floor(wrapped / 60)).padStart(2, "0");
  const m = String(wrapped % 60).padStart(2, "0");
  return `${h}.${m}`;
}

function subscribeMinute(onChange: () => void) {
  const id = window.setInterval(onChange, 30_000);
  return () => window.clearInterval(id);
}

function getClientMinute(): number | null {
  return getWibNowMinutes();
}

function getServerMinute(): number | null {
  return null;
}

export default function CelestialArc({
  weatherCode,
  isDay,
  sunrise,
  sunset,
  observedAt,
}: CelestialArcProps) {
  const liveMinutes = useSyncExternalStore(subscribeMinute, getClientMinute, getServerMinute);
  const nowMin = liveMinutes ?? parseHHMM(observedAt ?? "12.00", 720);

  const sunriseMin = parseHHMM(sunrise, 5 * 60 + 30);
  const sunsetMin = parseHHMM(sunset, 17 * 60 + 45);
  const dayActive = liveMinutes !== null ? nowMin >= sunriseMin && nowMin < sunsetMin : isDay;

  let progress = 0.5;
  if (dayActive) {
    const span = Math.max(60, sunsetMin - sunriseMin);
    progress = (nowMin - sunriseMin) / span;
  } else {
    const nightSpan = Math.max(60, 1440 - sunsetMin + sunriseMin);
    const elapsed = nowMin >= sunsetMin ? nowMin - sunsetMin : 1440 - sunsetMin + nowMin;
    progress = elapsed / nightSpan;
  }
  const t = Math.min(0.96, Math.max(0.04, progress));

  // Semi-ellipse arc: cx=140, cy=78, rx=108, ry=58
  const theta = Math.PI * (1 - t);
  const cx = 140 + 108 * Math.cos(theta);
  const cy = 78 - 58 * Math.sin(theta);

  const nearHorizon = dayActive && (nowMin - sunriseMin < 60 || sunsetMin - nowMin < 60);
  const phase = !dayActive ? "night" : nearHorizon ? "dusk" : "day";
  const kind = classifyWeatherCode(weatherCode);
  const label = describeWeatherCode(weatherCode, dayActive);

  // Build SVG arc path up to current point (progress trail)
  const arcTotalPath = "M 32 78 A 108 58 0 0 1 248 78";
  const arcActivePath = `M 32 78 A 108 58 0 0 1 ${cx.toFixed(1)} ${cy.toFixed(1)}`;
  const leftLabel = dayActive ? `Terbit ${sunrise}` : `Terbenam ${sunset}`;
  const rightLabel = dayActive ? `Terbenam ${sunset}` : `Terbit ${sunrise}`;

  return (
    <div className={styles.arcCard} data-phase={phase}>
      <div className={styles.topRow}>
        <span className={styles.conditionBadge}>
          <span className={styles.phaseDot} aria-hidden="true" />
          {label}
        </span>
        <span className={styles.timeText}>{formatHHMM(nowMin)} WIB</span>
      </div>

      <svg
        className={styles.svgWrap}
        viewBox="0 0 280 90"
        role="img"
        aria-label={`${label}, posisi ${dayActive ? "matahari" : "bulan"} pukul ${formatHHMM(nowMin)} WIB`}
      >
        {/* Horizon baseline */}
        <line x1="16" y1="78" x2="264" y2="78" stroke="rgba(15, 23, 42, 0.12)" strokeWidth="1" />

        {/* Dashed full orbit */}
        <path
          d={arcTotalPath}
          fill="none"
          stroke={dayActive ? "rgba(217, 119, 6, 0.22)" : "rgba(79, 70, 229, 0.22)"}
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {/* Elapsed path */}
        <path
          d={arcActivePath}
          fill="none"
          stroke={dayActive ? "#f59e0b" : "#6366f1"}
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Subtle night stars */}
        {!dayActive ? (
          <g fill="#6366f1">
            <circle cx="72" cy="24" r="1.3" className={styles.starPulse} />
            <circle cx="195" cy="18" r="1.5" className={styles.starPulseDelay} />
            <circle cx="222" cy="38" r="1.1" className={styles.starPulse} />
          </g>
        ) : null}

        {/* Subtle rain streaks for rainy codes */}
        {kind === "rain" || kind === "storm" ? (
          <g stroke="#3b82f6" strokeWidth="1.3" strokeLinecap="round" opacity="0.6">
            <line x1="112" y1="44" x2="108" y2="52" className={styles.rainDrop} />
            <line x1="140" y1="38" x2="136" y2="46" className={styles.rainDropDelay} />
            <line x1="168" y1="45" x2="164" y2="53" className={styles.rainDrop} />
          </g>
        ) : null}

        {/* Celestial body (Sun or Crescent Moon) */}
        {dayActive ? (
          <g transform={`translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`}>
            <circle r="11" fill="rgba(245, 158, 11, 0.16)" />
            <g className={styles.sunRays} stroke="#f59e0b" strokeWidth="1.4" strokeLinecap="round">
              <line x1="0" y1="-10.5" x2="0" y2="-13" />
              <line x1="0" y1="10.5" x2="0" y2="13" />
              <line x1="-10.5" y1="0" x2="-13" y2="0" />
              <line x1="10.5" y1="0" x2="13" y2="0" />
              <line x1="-7.4" y1="-7.4" x2="-9.2" y2="-9.2" />
              <line x1="7.4" y1="-7.4" x2="9.2" y2="-9.2" />
              <line x1="-7.4" y1="7.4" x2="-9.2" y2="9.2" />
              <line x1="7.4" y1="7.4" x2="9.2" y2="9.2" />
            </g>
            <circle r="6.5" fill="#f59e0b" />
          </g>
        ) : (
          <g transform={`translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`}>
            <circle r="11" fill="rgba(99, 102, 241, 0.14)" />
            <path
              d="M 2.5 -6.5 A 6.8 6.8 0 1 0 7.2 3.2 A 5.4 5.4 0 1 1 2.5 -6.5 Z"
              fill="#4f46e5"
            />
          </g>
        )}
      </svg>

      <div className={styles.horizonRow}>
        <span>{leftLabel}</span>
        <span>{rightLabel}</span>
      </div>
    </div>
  );
}
