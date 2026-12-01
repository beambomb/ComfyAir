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
  simulatedMinutes?: number | null;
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
  simulatedMinutes = null,
}: CelestialArcProps) {
  const liveMinutes = useSyncExternalStore(subscribeMinute, getClientMinute, getServerMinute);
  const nowMin = simulatedMinutes ?? liveMinutes ?? parseHHMM(observedAt ?? "12.00", 720);

  const sunriseMin = parseHHMM(sunrise, 5 * 60 + 30);
  const sunsetMin = parseHHMM(sunset, 17 * 60 + 45);
  const dayActive =
    simulatedMinutes !== null || liveMinutes !== null
      ? nowMin >= sunriseMin && nowMin < sunsetMin
      : isDay;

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

  // Semi-ellipse arc: cx=140, cy=80, rx=108, ry=58
  const theta = Math.PI * (1 - t);
  const cx = 140 + 108 * Math.cos(theta);
  const cy = 80 - 58 * Math.sin(theta);

  let phase: "dawn" | "day" | "dusk" | "night" = "day";
  if (!dayActive) {
    phase = "night";
  } else if (nowMin - sunriseMin < 75) {
    phase = "dawn";
  } else if (sunsetMin - nowMin < 75) {
    phase = "dusk";
  }

  const kind = classifyWeatherCode(weatherCode);
  const label = describeWeatherCode(weatherCode, dayActive);
  const showClouds = kind === "partly" || kind === "cloudy" || kind === "fog" || kind === "rain" || kind === "storm";

  const arcTotalPath = "M 32 80 A 108 58 0 0 1 248 80";
  const arcActivePath = `M 32 80 A 108 58 0 0 1 ${cx.toFixed(1)} ${cy.toFixed(1)}`;
  const leftLabel = dayActive ? `Terbit ${sunrise}` : `Terbenam ${sunset}`;
  const rightLabel = dayActive ? `Terbenam ${sunset}` : `Terbit ${sunrise}`;

  return (
    <div className={styles.arcCard} data-phase={phase}>
      <div className={styles.topRow}>
        <span className={styles.conditionBadge}>
          <span className={styles.phaseDot} aria-hidden="true" />
          {label}
        </span>
        <span className={styles.timeText}>
          {simulatedMinutes !== null ? `Simulasi ${formatHHMM(nowMin)} WIB` : `${formatHHMM(nowMin)} WIB`}
        </span>
      </div>

      <svg
        className={styles.svgWrap}
        viewBox="0 0 280 94"
        role="img"
        aria-label={`${label}, posisi ${dayActive ? "matahari" : "bulan"} pukul ${formatHHMM(nowMin)} WIB`}
      >
        <defs>
          <radialGradient id="sunGlowGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="moonGlowGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#a5b4fc" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Horizon baseline & endpoints */}
        <line
          x1="16"
          y1="80"
          x2="264"
          y2="80"
          stroke={dayActive ? "rgba(15, 23, 42, 0.14)" : "rgba(148, 163, 184, 0.24)"}
          strokeWidth="1"
        />
        <circle cx="32" cy="80" r="2.5" fill={dayActive ? "#f59e0b" : "#818cf8"} opacity="0.65" />
        <circle cx="248" cy="80" r="2.5" fill={dayActive ? "#f97316" : "#6366f1"} opacity="0.65" />

        {/* Dashed full orbit */}
        <path
          d={arcTotalPath}
          fill="none"
          stroke={dayActive ? "rgba(217, 119, 6, 0.25)" : "rgba(165, 180, 252, 0.25)"}
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {/* Elapsed glowing path */}
        <path
          d={arcActivePath}
          fill="none"
          stroke={dayActive ? "#f59e0b" : "#818cf8"}
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Night stars + occasional shooting star */}
        {!dayActive ? (
          <g fill="#e0e7ff">
            <circle cx="58" cy="30" r="1.2" className={styles.starPulse} />
            <circle cx="96" cy="18" r="1.4" className={styles.starPulseDelay} />
            <circle cx="152" cy="14" r="1.0" className={styles.starPulse} />
            <circle cx="204" cy="22" r="1.5" className={styles.starPulseDelay} />
            <circle cx="232" cy="40" r="1.1" className={styles.starPulse} />
            <line
              x1="215"
              y1="14"
              x2="229"
              y2="7"
              stroke="#c7d2fe"
              strokeWidth="1.2"
              strokeLinecap="round"
              className={styles.shootingStar}
            />
          </g>
        ) : null}

        {/* Drifting clouds */}
        {showClouds ? (
          <g
            fill={dayActive ? "rgba(255, 255, 255, 0.85)" : "rgba(148, 163, 184, 0.25)"}
            stroke={dayActive ? "rgba(148, 163, 184, 0.35)" : "rgba(199, 210, 254, 0.25)"}
            strokeWidth="0.8"
          >
            <path
              className={styles.cloudDriftSlow}
              d="M68 48 h26 a6 6 0 0 0 0 -12 a8 8 0 0 0 -15 -3 a6 6 0 0 0 -11 4 a5.5 5.5 0 0 0 0 11 z"
            />
            <path
              className={styles.cloudDriftFast}
              d="M180 54 h24 a5.5 5.5 0 0 0 0 -11 a7 7 0 0 0 -13 -3 a5.5 5.5 0 0 0 -11 4 a5 5 0 0 0 0 10 z"
            />
          </g>
        ) : null}

        {/* Multi-layer rain streaks */}
        {kind === "rain" || kind === "storm" ? (
          <g stroke={dayActive ? "#2563eb" : "#60a5fa"} strokeWidth="1.4" strokeLinecap="round">
            <line x1="76" y1="54" x2="72" y2="63" className={styles.rainDrop} />
            <line x1="92" y1="52" x2="88" y2="61" className={styles.rainDropDelay} />
            <line x1="138" y1="48" x2="134" y2="57" className={styles.rainDrop} />
            <line x1="184" y1="56" x2="180" y2="65" className={styles.rainDropDelay} />
            <line x1="202" y1="53" x2="198" y2="62" className={styles.rainDrop} />
          </g>
        ) : null}

        {/* Celestial body (Sun or Crescent Moon) with smooth position transition */}
        <g
          className={styles.celestialBody}
          style={{ transform: `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)` }}
        >
          {dayActive ? (
            <>
              <circle r="18" fill="url(#sunGlowGrad)" className={styles.sunHalo} />
              <g className={styles.sunRays} stroke="#f59e0b" strokeWidth="1.5" strokeLinecap="round">
                <line x1="0" y1="-10.5" x2="0" y2="-13.5" />
                <line x1="0" y1="10.5" x2="0" y2="13.5" />
                <line x1="-10.5" y1="0" x2="-13.5" y2="0" />
                <line x1="10.5" y1="0" x2="13.5" y2="0" />
                <line x1="-7.4" y1="-7.4" x2="-9.5" y2="-9.5" />
                <line x1="7.4" y1="-7.4" x2="9.5" y2="-9.5" />
                <line x1="-7.4" y1="7.4" x2="-9.5" y2="9.5" />
                <line x1="7.4" y1="7.4" x2="9.5" y2="9.5" />
              </g>
              <circle r="7" fill="#f59e0b" />
            </>
          ) : (
            <>
              <circle r="17" fill="url(#moonGlowGrad)" className={styles.moonHalo} />
              <path
                d="M 2.5 -7 A 7.2 7.2 0 1 0 7.6 3.5 A 5.7 5.7 0 1 1 2.5 -7 Z"
                fill="#e0e7ff"
              />
            </>
          )}
        </g>
      </svg>

      <div className={styles.horizonRow}>
        <span>{leftLabel}</span>
        <span>{rightLabel}</span>
      </div>
    </div>
  );
}
