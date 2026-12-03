"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchSleepSchedule, saveSleepSchedule } from "@/lib/api";
import {
  DEFAULT_SLEEP_SCHEDULE,
  computeSleepDebt,
  computeSleepDurationMinutes,
  suggestBedtimeForTarget,
  type SleepScheduleConfig,
} from "@/lib/sleep";
import { useComfortState } from "./ComfortProvider";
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
  const { auth } = useComfortState();

  const [config, setConfig] = useState<SleepScheduleConfig>(() => ({
    ...DEFAULT_SLEEP_SCHEDULE,
  }));
  const [hydratedLocal, setHydratedLocal] = useState(false);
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

  const durationHours = useMemo(() => {
    const mins = computeSleepDurationMinutes(config.bedtime, config.wake_time);
    return Math.round((mins / 60) * 100) / 100;
  }, [config.bedtime, config.wake_time]);

  const debt = useMemo(
    () =>
      computeSleepDebt(durationHours, config.target_sleep_hours, durationHours),
    [durationHours, config.target_sleep_hours],
  );

  const suggestedBedtime = suggestBedtimeForTarget(
    config.wake_time,
    config.target_sleep_hours,
  );
  const needsEarlierBedtime = debt.nightly_delta_hours < -0.05;

  async function handleSave() {
    if (!auth.accessToken) {
      setNotice({
        text: "Saved on this device. Sign in to sync across devices.",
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
        target_sleep_hours: config.target_sleep_hours,
        recent_avg_sleep_hours: durationHours,
      });
      setConfig(saved);
      setNotice({ text: "Sleep schedule saved.", tone: "ok" });
    } catch {
      setNotice({ text: "Failed to save sleep schedule.", tone: "error" });
    } finally {
      setSaving(false);
    }
  }

  function handleApplySuggestedBedtime() {
    setConfig((prev) => ({
      ...prev,
      bedtime: suggestedBedtime,
      recent_avg_sleep_hours: prev.target_sleep_hours,
    }));
    setNotice({
      text: `Bedtime shifted earlier to ${suggestedBedtime} to match your target.`,
      tone: "ok",
    });
  }

  return (
    <main id="main-content" className={styles.main}>
      <div className="container">
        <div className={styles.topRow}>
          <h1 className={styles.heading}>Sleep Debt</h1>
          <p className={styles.scoreReadout}>
            Score <strong>{debt.sleep_score}/100</strong> · {debt.status_label}
          </p>
        </div>

        <div className={styles.sleepGrid}>
          <section className={styles.controlsCol} aria-label="Sleep schedule and target">
            <div className={styles.timeFields}>
              <div className={styles.fieldGroup}>
                <label htmlFor="sleep-bedtime" className={styles.fieldLabel}>
                  Bedtime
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
                  Wake time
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

            <div className={styles.chartSection}>
              <SleepDebtChart
                targetHours={debt.daily_need_hours}
                plannedHours={debt.planned_duration_hours}
              />
            </div>

            <div className={styles.targetBlock}>
              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>Ideal daily sleep</span>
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
                    aria-label="Decrease sleep target"
                  >
                    −
                  </button>
                  <span className={styles.stepperReadout}>
                    {config.target_sleep_hours.toFixed(1)} hrs / night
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
                    aria-label="Increase sleep target"
                  >
                    +
                  </button>
                </div>
              </div>

              <dl className={styles.metricsList}>
                <div className={styles.metricRow}>
                  <dt>Tonight&apos;s duration</dt>
                  <dd>{debt.planned_duration_hours.toFixed(1)} hrs</dd>
                </div>
                <div className={styles.metricRow}>
                  <dt>Projected 7-day debt</dt>
                  <dd>
                    {debt.weekly_sleep_debt_hours > 0
                      ? `${debt.weekly_sleep_debt_hours.toFixed(1)} hrs`
                      : "0 hrs (on track)"}
                  </dd>
                </div>
              </dl>

              <div className={styles.actionRow}>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Schedule"}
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
                  Saved locally.{" "}
                  <Link href="/login" className={styles.inlineLink}>
                    Sign in
                  </Link>{" "}
                  to sync.
                </p>
              )}
            </div>
          </section>

          <section className={styles.chatCol} aria-label="AI Sleep Assistant">
            <div className={styles.chatWindow}>
              <div className={styles.chatHeader}>
                <div className={styles.chatTitleGroup}>
                  <span className={styles.chatDot} aria-hidden="true" />
                  <span className={styles.aiSlotLabel}>AI Sleep Assistant</span>
                </div>
                <span className={styles.aiSlotTag}>Ready to connect</span>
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
                      Move bedtime to {suggestedBedtime}
                    </button>
                  )}
                </div>
              </div>

              <div className={styles.chatComposer} aria-disabled="true">
                <span className={styles.aiPromptPlaceholder}>
                  Ask the AI Assistant about sleep schedules & rhythm...
                </span>
                <span className={styles.chatSendBadge}>Soon</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
