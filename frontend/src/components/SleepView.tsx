"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  fetchSleepCurve,
  fetchSleepSchedule,
  saveSleepSchedule,
} from "@/lib/api";
import { formatPercent, formatRupiah } from "@/lib/comfort";
import {
  DEFAULT_SLEEP_SCHEDULE,
  buildLocalSleepCurve,
  computeSleepDebt,
  computeSleepDurationMinutes,
  suggestBedtimeForTarget,
  type SleepCurveResult,
  type SleepScheduleConfig,
} from "@/lib/sleep";
import { kwToPk, useComfortDispatch, useComfortState } from "./ComfortProvider";
import SleepCurveChart from "./SleepCurveChart";
import SleepDebtChart from "./SleepDebtChart";
import styles from "./SleepView.module.css";

const LOCAL_SLEEP_STORAGE_KEY = "comfyair.sleep_schedule.v1";

function readLocalSchedule(): SleepScheduleConfig | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_SLEEP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SleepScheduleConfig>;
    if (!parsed.bedtime || !parsed.wake_time) return null;
    return { ...DEFAULT_SLEEP_SCHEDULE, ...parsed };
  } catch {
    return null;
  }
}

export default function SleepView() {
  const { controls, auth, recommendation } = useComfortState();
  const dispatch = useComfortDispatch();

  const [config, setConfig] = useState<SleepScheduleConfig>(() => ({
    ...DEFAULT_SLEEP_SCHEDULE,
  }));
  const [hydratedLocal, setHydratedLocal] = useState(false);
  const [remoteCurve, setRemoteCurve] = useState<SleepCurveResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "error" } | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const local = readLocalSchedule();
      if (local) setConfig(local);
      setHydratedLocal(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydratedLocal) return;
    try {
      window.localStorage.setItem(LOCAL_SLEEP_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota issues cleanly.
    }
  }, [config, hydratedLocal]);

  useEffect(() => {
    const token = auth.accessToken;
    if (!token) return;
    let active = true;
    fetchSleepSchedule(token)
      .then((serverCfg) => {
        if (active) setConfig(serverCfg);
      })
      .catch(() => {
        // Keep local draft when offline or unmigrated.
      });
    return () => {
      active = false;
    };
  }, [auth.accessToken]);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 4200);
    return () => window.clearTimeout(id);
  }, [notice]);

  const durationMinutes = useMemo(
    () => computeSleepDurationMinutes(config.bedtime, config.wake_time),
    [config.bedtime, config.wake_time],
  );
  const maxPreCool = Math.max(0, durationMinutes - 1);
  const effectivePreCool = Math.max(0, Math.min(config.pre_cool_minutes, maxPreCool));

  const localFallback = useMemo(
    () =>
      buildLocalSleepCurve(
        {
          ...config,
          pre_cool_minutes: effectivePreCool,
          outdoor_temp: controls.outdoorTemp,
          humidity: controls.humidity,
          ac_power_pk: kwToPk(controls.acPowerKw),
          electricity_rate_per_kwh: controls.tariffPerKwh,
        },
        recommendation.personalBiasC,
      ),
    [
      config,
      effectivePreCool,
      controls.outdoorTemp,
      controls.humidity,
      controls.acPowerKw,
      controls.tariffPerKwh,
      recommendation.personalBiasC,
    ],
  );

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      fetchSleepCurve(
        {
          ...config,
          pre_cool_minutes: effectivePreCool,
          outdoor_temp: controls.outdoorTemp,
          humidity: controls.humidity,
          ac_power_pk: kwToPk(controls.acPowerKw),
          electricity_rate_per_kwh: controls.tariffPerKwh,
        },
        auth.accessToken,
      )
        .then((res) => {
          if (active) setRemoteCurve(res);
        })
        .catch(() => {
          if (active) setRemoteCurve(null);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    config,
    effectivePreCool,
    controls.outdoorTemp,
    controls.humidity,
    controls.acPowerKw,
    controls.tariffPerKwh,
    auth.accessToken,
  ]);

  const curve = remoteCurve ?? localFallback;
  // Derive sleep debt directly from the schedule duration set above vs target_sleep_hours.
  const debt = useMemo(
    () =>
      computeSleepDebt(
        curve.duration_hours,
        config.target_sleep_hours,
        curve.duration_hours,
      ),
    [curve.duration_hours, config.target_sleep_hours],
  );
  const suggestedBedtime = suggestBedtimeForTarget(
    config.wake_time,
    config.target_sleep_hours,
  );
  const needsEarlierBedtime = debt.nightly_delta_hours < -0.05;
  const isSleepMode = controls.mode === "SLEEP";

  async function handleSave() {
    if (!auth.accessToken) {
      setNotice({
        text: "Tersimpan di perangkat ini. Masuk untuk sinkron akun.",
        tone: "ok",
      });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const saved = await saveSleepSchedule(auth.accessToken, {
        bedtime: config.bedtime,
        wake_time: config.wake_time,
        initial_temp_c: config.initial_temp_c,
        pre_cool_minutes: effectivePreCool,
        target_sleep_hours: config.target_sleep_hours,
        recent_avg_sleep_hours: curve.duration_hours,
        schedule_enabled: config.schedule_enabled,
      });
      setConfig(saved);
      setNotice({ text: "Jadwal tidur tersimpan.", tone: "ok" });
    } catch {
      setNotice({ text: "Gagal menyimpan jadwal.", tone: "error" });
    } finally {
      setSaving(false);
    }
  }

  function handleActivateSleepMode() {
    dispatch({ type: "mode/set", mode: "SLEEP" });
    setConfig((prev) => ({ ...prev, schedule_enabled: true }));
    setNotice({
      text: "Mode Tidur diaktifkan di Dasbor.",
      tone: "ok",
    });
  }

  function handleApplySuggestedBedtime() {
    setConfig((prev) => ({
      ...prev,
      bedtime: suggestedBedtime,
      recent_avg_sleep_hours: prev.target_sleep_hours,
    }));
    setNotice({
      text: `Jam tidur dimajukan ke ${suggestedBedtime.replace(":", ".")} sesuai target.`,
      tone: "ok",
    });
  }

  return (
    <main id="main-content" className={styles.main}>
      <div className="container">
        <section className={styles.scheduleSection} aria-labelledby="jadwal-heading">
          <div className={styles.topRow}>
            <h1 id="jadwal-heading" className={styles.heading}>
              Jadwal Tidur
            </h1>

            <div
              role="radiogroup"
              aria-label="Status jadwal tidur"
              className={styles.statusSegmented}
            >
              <label
                className={styles.segmentOption}
                data-checked={config.schedule_enabled ? "" : undefined}
              >
                <input
                  type="radio"
                  name="sleep-enabled"
                  checked={config.schedule_enabled}
                  onChange={() =>
                    setConfig((prev) => ({ ...prev, schedule_enabled: true }))
                  }
                  className={styles.radioInput}
                />
                Aktif
              </label>
              <label
                className={styles.segmentOption}
                data-checked={!config.schedule_enabled ? "" : undefined}
              >
                <input
                  type="radio"
                  name="sleep-enabled"
                  checked={!config.schedule_enabled}
                  onChange={() =>
                    setConfig((prev) => ({ ...prev, schedule_enabled: false }))
                  }
                  className={styles.radioInput}
                />
                Nonaktif
              </label>
            </div>
          </div>

          <div className={styles.sleepGrid}>
            <div className={styles.controlsCol}>
              <div className={styles.timeFields}>
                <div className={styles.fieldGroup}>
                  <label htmlFor="sleep-bedtime" className={styles.fieldLabel}>
                    Jam tidur
                  </label>
                  <input
                    id="sleep-bedtime"
                    type="time"
                    value={config.bedtime}
                    onChange={(e) =>
                      e.target.value &&
                      setConfig((prev) => ({ ...prev, bedtime: e.target.value }))
                    }
                    className={styles.fieldControl}
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <label htmlFor="sleep-waketime" className={styles.fieldLabel}>
                    Jam bangun
                  </label>
                  <input
                    id="sleep-waketime"
                    type="time"
                    value={config.wake_time}
                    onChange={(e) =>
                      e.target.value &&
                      setConfig((prev) => ({ ...prev, wake_time: e.target.value }))
                    }
                    className={styles.fieldControl}
                  />
                </div>
              </div>

              <div className={styles.slotGrid}>
                <div className={styles.fieldGroup}>
                  <span className={styles.fieldLabel}>Suhu awal</span>
                  <div className={styles.singleStepper}>
                    <button
                      type="button"
                      className={styles.stepperBtn}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          initial_temp_c: Math.max(18, prev.initial_temp_c - 1),
                        }))
                      }
                      disabled={config.initial_temp_c <= 18}
                      aria-label="Turunkan suhu awal"
                    >
                      −
                    </button>
                    <span className={styles.stepperReadout}>{config.initial_temp_c}°C</span>
                    <button
                      type="button"
                      className={styles.stepperBtn}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          initial_temp_c: Math.min(25, prev.initial_temp_c + 1),
                        }))
                      }
                      disabled={config.initial_temp_c >= 25}
                      aria-label="Naikkan suhu awal"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label htmlFor="sleep-precool" className={styles.fieldLabel}>
                    Durasi pre-cool
                  </label>
                  <div className={styles.singleStepper}>
                    <button
                      type="button"
                      className={styles.stepperBtn}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          pre_cool_minutes: Math.max(0, effectivePreCool - 15),
                        }))
                      }
                      disabled={effectivePreCool <= 0}
                      aria-label="Kurangi durasi pre-cool"
                    >
                      −
                    </button>
                    <div className={styles.stepperInputWrap}>
                      <input
                        id="sleep-precool"
                        type="number"
                        min={0}
                        max={maxPreCool}
                        step={5}
                        value={effectivePreCool}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          if (!Number.isFinite(parsed)) return;
                          setConfig((prev) => ({
                            ...prev,
                            pre_cool_minutes: Math.max(0, Math.min(maxPreCool, Math.round(parsed))),
                          }));
                        }}
                        className={styles.stepperNumberInput}
                        aria-label="Durasi pre-cool dalam menit"
                      />
                      <span className={styles.stepperUnit}>mnt</span>
                    </div>
                    <button
                      type="button"
                      className={styles.stepperBtn}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          pre_cool_minutes: Math.min(maxPreCool, effectivePreCool + 15),
                        }))
                      }
                      disabled={effectivePreCool >= maxPreCool}
                      aria-label="Tambah durasi pre-cool"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className={styles.actionRow}>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving ? "Menyimpan..." : "Simpan Jadwal"}
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={handleActivateSleepMode}
                  disabled={isSleepMode}
                >
                  {isSleepMode ? "Mode Tidur Aktif" : "Aktifkan Mode Tidur"}
                </button>
              </div>

              {notice && (
                <p
                  className={styles.notice}
                  data-tone={notice.tone === "error" ? "error" : undefined}
                  role="status"
                >
                  {notice.text}
                </p>
              )}

              {auth.status !== "authenticated" && (
                <p className={styles.guestNote}>
                  Tersimpan lokal.{" "}
                  <Link href="/login" className={styles.inlineLink}>
                    Masuk akun
                  </Link>{" "}
                  untuk sinkronisasi.
                </p>
              )}
            </div>

            <div className={styles.visualCol}>
              <div className={styles.heroResult}>
                <span className={styles.resultLabel}>
                  {curve.duration_hours.toFixed(1)} jam tidur
                </span>
                <p className={styles.resultValue}>
                  {curve.initial_temp_c}°C → {curve.peak_setpoint_c}°C
                </p>
                <p className={styles.resultSub}>
                  Hemat{" "}
                  <strong className={styles.accentStrong}>
                    {formatRupiah(curve.savings_vs_constant_initial_idr)}/malam
                  </strong>{" "}
                  (−{formatPercent(curve.savings_vs_constant_initial_pct)})
                </p>
              </div>

              <SleepCurveChart
                points={curve.points}
                initialTempC={curve.initial_temp_c}
                peakSetpointC={curve.peak_setpoint_c}
              />
            </div>
          </div>
        </section>

        <section className={styles.debtSection} aria-labelledby="debt-heading">
          <div className={styles.debtTopRow}>
            <h2 id="debt-heading" className={styles.sectionTitle}>
              Utang Tidur & Rekomendasi
            </h2>
            <p className={styles.scoreReadout}>
              Skor <strong>{debt.sleep_score}/100</strong> · {debt.status_label}
            </p>
          </div>

          <div className={styles.sleepGrid}>
            <div className={styles.controlsCol}>
              <SleepDebtChart
                targetHours={debt.daily_need_hours}
                plannedHours={debt.planned_duration_hours}
              />

              <div className={styles.targetBlock}>
                <div className={styles.fieldGroup}>
                  <span className={styles.fieldLabel}>Target tidur ideal</span>
                  <div className={styles.singleStepper}>
                    <button
                      type="button"
                      className={styles.stepperBtn}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          target_sleep_hours: Math.max(5.5, prev.target_sleep_hours - 0.5),
                        }))
                      }
                      disabled={config.target_sleep_hours <= 5.5}
                      aria-label="Kurangi target tidur"
                    >
                      −
                    </button>
                    <span className={styles.stepperReadout}>
                      {config.target_sleep_hours.toFixed(1)} jam / malam
                    </span>
                    <button
                      type="button"
                      className={styles.stepperBtn}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          target_sleep_hours: Math.min(9.5, prev.target_sleep_hours + 0.5),
                        }))
                      }
                      disabled={config.target_sleep_hours >= 9.5}
                      aria-label="Tambah target tidur"
                    >
                      +
                    </button>
                  </div>
                </div>

                <dl className={styles.metricsList}>
                  <div className={styles.metricRow}>
                    <dt>Durasi jadwal malam ini</dt>
                    <dd>{debt.planned_duration_hours.toFixed(1)} jam</dd>
                  </div>
                  <div className={styles.metricRow}>
                    <dt>Proyeksi utang 7 hari</dt>
                    <dd>
                      {debt.weekly_sleep_debt_hours > 0
                        ? `${debt.weekly_sleep_debt_hours.toFixed(1)} jam`
                        : "0 jam (terpenuhi)"}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className={styles.visualCol}>
              <div className={styles.chatWindow} aria-label="Jendela Asisten Tidur AI">
                <div className={styles.chatHeader}>
                  <div className={styles.chatTitleGroup}>
                    <span className={styles.chatDot} aria-hidden="true" />
                    <span className={styles.aiSlotLabel}>Asisten Tidur AI</span>
                  </div>
                  <span className={styles.aiSlotTag}>Slot siap integrasi</span>
                </div>

                <div className={styles.chatMessages}>
                  <div className={styles.chatBubbleBot}>
                    <p className={styles.chatBubbleText}>{debt.advice}</p>
                    {needsEarlierBedtime && (
                      <button
                        type="button"
                        className={styles.aiActionBtn}
                        onClick={handleApplySuggestedBedtime}
                      >
                        Majukan jam tidur ke {suggestedBedtime.replace(":", ".")}
                      </button>
                    )}
                  </div>
                </div>

                <div className={styles.chatComposer} aria-disabled="true">
                  <span className={styles.aiPromptPlaceholder}>
                    Tanya Asisten AI seputar jadwal & ritme tidur...
                  </span>
                  <span className={styles.chatSendBadge}>Segera</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
