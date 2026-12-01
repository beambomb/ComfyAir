"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatWibTime } from "@/lib/dateline";
import { useComfortDispatch, useComfortState, type ThemeMode } from "./ComfortProvider";
import styles from "./Header.module.css";

const NAV_ITEMS = [
  { href: "/", label: "Dasbor" },
  { href: "/penghematan", label: "Penghematan" },
  { href: "/akun", label: "Akun" },
] as const;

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

function isActive(pathname: string, href: string): boolean {
  const current = pathname.replace(/\/+$/, "") || "/";
  const target = href.replace(/\/+$/, "") || "/";
  return current === target;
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

export default function Header() {
  const pathname = usePathname();
  const { city, themeMode, controls } = useComfortState();
  const dispatch = useComfortDispatch();
  const minute = useSyncExternalStore(subscribeMinute, getMinute, getServerMinute);
  const wib = minute === null ? null : formatWibTime(minute * 60_000);
  const isSimTime = controls.simulatedMinutes !== null;

  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <Link href="/" className={styles.brand}>
          <svg
            className={styles.logo}
            viewBox="0 0 32 32"
            width="24"
            height="24"
            aria-hidden="true"
            focusable="false"
          >
            <rect width="32" height="32" rx="7" fill="#0057d9" />
            <path
              d="M17.2 11.6a6.2 6.2 0 1 0 0 8.8"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="23.5" cy="10.5" r="2.5" fill="none" stroke="#ffffff" strokeWidth="2.2" />
          </svg>
          <span>ComfyAir</span>
        </Link>

        <nav aria-label="Navigasi utama" className={styles.nav}>
          <ul className={styles.navList}>
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={styles.navLink}
                    aria-current={active ? "page" : undefined}
                    data-active={active ? "" : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className={styles.rightMeta}>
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
      </div>
    </header>
  );
}
