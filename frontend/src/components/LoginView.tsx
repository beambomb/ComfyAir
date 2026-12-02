"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  fetchPreferences,
  loginUser,
  logoutUser,
  registerUser,
  type UserProfile,
} from "@/lib/api";
import { MODE_LABEL } from "@/lib/comfort";
import AmbientStatus from "./AmbientStatus";
import BrandLogo from "./BrandLogo";
import CelestialArc from "./CelestialArc";
import {
  AUTH_STORAGE_KEY,
  pkToKw,
  useComfortDispatch,
  useComfortState,
} from "./ComfortProvider";
import styles from "./LoginView.module.css";

function getSafeNextPath(): string {
  if (typeof window === "undefined") return "/";
  const raw = new URLSearchParams(window.location.search).get("next");
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/login")) {
    return "/";
  }
  return raw;
}

const DEMO_ACCOUNTS = {
  user: {
    name: "Tim AB to Z",
    email: "demo@comfyair.id",
    password: "comfyair123",
    label: "Pengguna Demo",
    note: "Dasbor & penghematan",
  },
  admin: {
    name: "Admin ComfyAir",
    email: "admin@comfyair.id",
    password: "admin123",
    label: "Admin Demo",
    note: "Log & kelola pengguna",
  },
} as const;

type DemoAccountKind = keyof typeof DEMO_ACCOUNTS;

export default function LoginView() {
  const router = useRouter();
  const { weather, controls, auth, recommendation: rec } = useComfortState();
  const dispatch = useComfortDispatch();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeDemo, setActiveDemo] = useState<DemoAccountKind | null>(null);

  const arcProps =
    weather.status === "live"
      ? {
          weatherCode: weather.weatherCode,
          isDay: weather.isDay,
          sunrise: weather.sunrise,
          sunset: weather.sunset,
          observedAt: weather.observedAt,
          simulatedMinutes: controls.simulatedMinutes,
        }
      : {
          weatherCode: 0,
          isDay: true,
          sunrise: "05.30",
          sunset: "17.45",
          simulatedMinutes: controls.simulatedMinutes,
        };

  async function completeLogin(
    accessToken: string,
    refreshToken: string,
    user: UserProfile,
  ) {
    window.localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({ accessToken, refreshToken }),
    );
    dispatch({ type: "auth/login", user, accessToken, refreshToken });

    const pref = await fetchPreferences(accessToken).catch(() => null);
    if (pref) {
      const acPowerKw = pkToKw(pref.ac_power_pk);
      dispatch({ type: "acPower/set", value: acPowerKw });
      dispatch({ type: "tariff/set", value: pref.electricity_rate_per_kwh });
      if (pref.preferred_city) dispatch({ type: "city/set", city: pref.preferred_city });
      dispatch({
        type: "prefs/synced",
        acPowerKw,
        tariffPerKwh: pref.electricity_rate_per_kwh,
        city: pref.preferred_city || undefined,
      });
    }

    router.push(getSafeNextPath());
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setActiveDemo(null);
    setSubmitting(true);
    try {
      const res =
        mode === "login"
          ? await loginUser(email, password)
          : await registerUser(name, email, password);
      await completeLogin(res.access_token, res.refresh_token, res.user);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Autentikasi gagal");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin(kind: DemoAccountKind) {
    const account = DEMO_ACCOUNTS[kind];
    setMode("login");
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
    setActiveDemo(kind);
    setSubmitting(true);
    try {
      const res = await loginUser(account.email, account.password);
      await completeLogin(res.access_token, res.refresh_token, res.user);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal terhubung ke server autentikasi");
    } finally {
      setSubmitting(false);
      setActiveDemo(null);
    }
  }

  async function handleLogout() {
    await logoutUser(auth.refreshToken);
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    dispatch({ type: "auth/logout" });
  }

  return (
    <div className={styles.pageShell}>
      <div className={`container ${styles.topBar}`}>
        <BrandLogo href={auth.status === "authenticated" ? "/" : null} />
        <AmbientStatus />
      </div>

      <main id="main-content" className={styles.main}>
        <div className="container">
          <div className={styles.layout}>
            <section aria-labelledby="login-intro-heading" className={styles.introCol}>
              <div className={styles.hookBlock} data-enter="">
                <h1 id="login-intro-heading" className={styles.heading}>
                  Suhu ruang pas, listrik lebih hemat.
                </h1>
              </div>

              <div className={styles.previewWrap} data-enter="">
                <div className={styles.previewHead}>
                  <span className={styles.previewLabel}>Cuaca</span>
                  <span className={styles.previewBadge}>
                    {rec.setpoint}°C · Mode {MODE_LABEL[controls.mode]}
                  </span>
                </div>

                <div className={styles.arcFrame}>
                  <CelestialArc {...arcProps} />
                </div>

                <div className={styles.metricGrid}>
                  <div className={styles.metricTile}>
                    <span className={styles.metricLabel}>Suhu Luar</span>
                    <div className={styles.metricBottom}>
                      <span className={styles.metricValue}>{controls.outdoorTemp}°C</span>
                      <span className={styles.metricSub}>
                        {weather.status === "live" ? "Open-Meteo live" : "Data contoh"}
                      </span>
                    </div>
                  </div>

                  <div className={styles.metricTile}>
                    <span className={styles.metricLabel}>Kelembapan</span>
                    <div className={styles.metricBottom}>
                      <span className={styles.metricValue}>{controls.humidity}%</span>
                      <span className={styles.metricSub}>Indeks panas {rec.heatIndexC}°C</span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section aria-labelledby="login-card-heading" className={styles.cardCol} data-enter="">
              <div className={styles.card}>
                {auth.status === "authenticated" && auth.user ? (
                  <div className={styles.signedInBox}>
                    <h2 id="login-card-heading" className={styles.cardTitle}>
                      Kamu sudah masuk
                    </h2>
                    <p className={styles.signedInText}>
                      Aktif sebagai <strong>{auth.user.name}</strong> ({auth.user.email}).
                    </p>
                    <div className={styles.signedInActions}>
                      <Link href="/" className={styles.primaryLinkBtn}>
                        Buka Dasbor
                      </Link>
                      {auth.user.role === "admin" ? (
                        <Link href="/admin" className={styles.secondaryLinkBtn}>
                          Panel Admin
                        </Link>
                      ) : null}
                      <Link href="/akun" className={styles.secondaryLinkBtn}>
                        Lihat Profil Akun
                      </Link>
                      <button type="button" className={styles.textDangerBtn} onClick={handleLogout}>
                        Keluar dari akun
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h2 id="login-card-heading" className="visually-hidden">
                      Formulir masuk dan daftar akun
                    </h2>

                    <div role="radiogroup" aria-label="Mode akun" className={styles.authToggle}>
                      <label
                        className={styles.toggleOpt}
                        data-checked={mode === "login" ? "" : undefined}
                      >
                        <input
                          type="radio"
                          name="login-mode"
                          checked={mode === "login"}
                          onChange={() => {
                            setMode("login");
                            setError(null);
                          }}
                          className={styles.radioInput}
                        />
                        Masuk
                      </label>
                      <label
                        className={styles.toggleOpt}
                        data-checked={mode === "register" ? "" : undefined}
                      >
                        <input
                          type="radio"
                          name="login-mode"
                          checked={mode === "register"}
                          onChange={() => {
                            setMode("register");
                            setError(null);
                          }}
                          className={styles.radioInput}
                        />
                        Daftar
                      </label>
                    </div>

                    <form onSubmit={handleSubmit} className={styles.authForm}>
                      {mode === "register" ? (
                        <div className={styles.fieldGroup}>
                          <label htmlFor="login-name" className={styles.fieldLabel}>
                            Nama
                          </label>
                          <input
                            id="login-name"
                            name="name"
                            type="text"
                            autoComplete="name"
                            required
                            minLength={2}
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className={styles.fieldControl}
                            placeholder="Nama lengkap"
                          />
                        </div>
                      ) : null}

                      <div className={styles.fieldGroup}>
                        <label htmlFor="login-email" className={styles.fieldLabel}>
                          Email
                        </label>
                        <input
                          id="login-email"
                          name="email"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className={styles.fieldControl}
                          placeholder="nama@contoh.id"
                        />
                      </div>

                      <div className={styles.fieldGroup}>
                        <label htmlFor="login-password" className={styles.fieldLabel}>
                          Kata sandi
                        </label>
                        <div className={styles.passwordWrap}>
                          <input
                            id="login-password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete={mode === "login" ? "current-password" : "new-password"}
                            required
                            minLength={6}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className={`${styles.fieldControl} ${styles.passwordInput}`}
                            placeholder="Minimal 6 karakter"
                          />
                          <button
                            type="button"
                            className={styles.togglePasswordBtn}
                            aria-pressed={showPassword}
                            aria-label={
                              showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"
                            }
                            onClick={() => setShowPassword((prev) => !prev)}
                          >
                            {showPassword ? "Tutup" : "Lihat"}
                          </button>
                        </div>
                      </div>

                      {error ? (
                        <p role="alert" className={styles.errorText}>
                          {error}
                        </p>
                      ) : null}

                      <div className={styles.formActions}>
                        <button type="submit" className={styles.submitBtn} disabled={submitting}>
                          {submitting && !activeDemo
                            ? "Memproses..."
                            : mode === "login"
                              ? "Masuk"
                              : "Daftar"}
                        </button>
                      </div>

                      <div className={styles.demoSection}>
                        <p className={styles.demoHeading}>Masuk cepat akun demo</p>
                        <div className={styles.demoGrid}>
                          {(["user", "admin"] as const).map((kind) => {
                            const account = DEMO_ACCOUNTS[kind];
                            const isLoading = submitting && activeDemo === kind;
                            return (
                              <button
                                key={kind}
                                type="button"
                                className={styles.demoOptionBtn}
                                disabled={submitting}
                                onClick={() => void handleDemoLogin(kind)}
                              >
                                <span className={styles.demoOptionTop}>
                                  <span className={styles.demoOptionTitle}>
                                    {isLoading ? "Memproses..." : account.label}
                                  </span>
                                  <span className={styles.demoOptionEmail}>{account.email}</span>
                                </span>
                                <span className={styles.demoOptionNote}>{account.note}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </form>
                  </>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
