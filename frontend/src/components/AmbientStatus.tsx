"use client";

import { useSyncExternalStore } from "react";
import { formatWibTime } from "@/lib/dateline";
import { useComfortDispatch, useComfortState, type ThemeMode } from "./ComfortProvider";
import styles from "./AmbientStatus.module.css";

const THEME_LABEL: Record<ThemeMode, string> = {
  auto: "Auto",
  light: "Terang",
  dark: "Gelap",
};

function formatSimTime(minutes: number): string {
  const wrapped = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = String(Math.floor(wrapped / 60)).padStart(2, "0");
  const m = String(wrapped % 60).padStart(2, "0");
  return `${h}.${m} WIB`;
}

function subscribeMinute(onChange: () => void) {
  const id = window.setInterval(onChange, 15_000);
  return () => window.clearInterval(id);
}

function getMinute(): number | null {
  return Math.floor(Date.now() / 60_000);
}

function getServerMinute(): number | null {
  return null;
}

export default function AmbientStatus({ className }: { className?: string }) {
  const { city, themeMode, controls } = useComfortState();
  const dispatch = useComfortDispatch();
  const minute = useSyncExternalStore(subscribeMinute, getMinute, getServerMinute);
  const wib = minute === null ? null : formatWibTime(minute * 60_000);
  const isSimTime = controls.simulatedMinutes !== null;

  return (
    <div className={className ? `${styles.rightMeta} ${className}` : styles.rightMeta}>
      <p className={styles.location}>
        {city}
        {isSimTime ? (
          <>, {formatSimTime(controls.simulatedMinutes!)}</>
        ) : wib ? (
          <>
            , <time dateTime={wib.iso}>{wib.text}</time>
          </>
        ) : null}
      </p>

      <button
        type="button"
        className={styles.themeToggle}
        aria-label={`Mode tema: ${THEME_LABEL[themeMode]}. Klik untuk mengganti`}
        title={`Tema: ${THEME_LABEL[themeMode]}`}
        onClick={() => dispatch({ type: "theme/cycle" })}
      >
        <span className={styles.themeDot} data-mode={themeMode} aria-hidden="true" />
        <span>{THEME_LABEL[themeMode]}</span>
      </button>
    </div>
  );
}
