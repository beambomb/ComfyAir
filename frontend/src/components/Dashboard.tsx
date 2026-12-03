"use client";

import { useEffect, useState } from "react";
import {
  resetComfortFeedback,
  savePreferences,
  submitComfortFeedback,
  type ComfortRating,
} from "@/lib/api";
import { HUMIDITY, MODE_LABEL, MODES, OUTDOOR } from "@/lib/comfort";
import CelestialArc from "./CelestialArc";
import { useComfortDispatch, useComfortState } from "./ComfortProvider";
import styles from "./Dashboard.module.css";

const FEEDBACK_OPTIONS: readonly { rating: ComfortRating; label: string }[] = [
  { rating: "too_cold", label: "Too cold" },
  { rating: "just_right", label: "Just right" },
  { rating: "too_warm", label: "Too warm" },
];

const TIME_PRESETS: readonly { label: string; minutes: number }[] = [
  { label: "Morning", minutes: 8 * 60 },
  { label: "Noon", minutes: 13 * 60 },
  { label: "Dusk", minutes: 17 * 60 + 30 },
  { label: "Night", minutes: 22 * 60 },
];

function formatMinutesHHMM(minutes: number): string {
  const wrapped = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = String(Math.floor(wrapped / 60)).padStart(2, "0");
  const m = String(wrapped % 60).padStart(2, "0");
  return `${h}.${m}`;
}

function currentWibMinutes(): number {
  const d = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const raw = d.getUTCHours() * 60 + d.getUTCMinutes();
  return Math.floor(raw / 15) * 15;
}

export default function Dashboard() {
  const {
    city,
    cities,
    weather,
    controls,
    auth,
    recommendation: rec,
    apiLink: link,
    predicting,
  } = useComfortState();
  const dispatch = useComfortDispatch();

  const [fbBusy, setFbBusy] = useState(false);
  const [lastRating, setLastRating] = useState<ComfortRating | null>(null);
  const [fbNotice, setFbNotice] = useState<{ text: string; tone: "ok" | "error" } | null>(null);
  const [simMode, setSimMode] = useState(false);

  useEffect(() => {
    if (!fbNotice) return;
    const id = window.setTimeout(() => setFbNotice(null), 4000);
    return () => window.clearTimeout(id);
  }, [fbNotice]);

  const atMinTemp = controls.outdoorTemp <= OUTDOOR.min;
  const atMaxTemp = controls.outdoorTemp >= OUTDOOR.max;
  const atMinHum = controls.humidity <= HUMIDITY.min;
  const atMaxHum = controls.humidity >= HUMIDITY.max;

  const tempDiff = controls.outdoorTemp - rec.setpoint;
  const isTurnOffSuggested = controls.power && rec.setpoint > controls.outdoorTemp;
  const activeTimeMinutes = controls.simulatedMinutes ?? currentWibMinutes();

  let setpointStatusText = "AC is turned off";
  let statusTone: "cooling" | "warn" | "off" = "off";
  if (controls.power) {
    if (isTurnOffSuggested) {
      setpointStatusText = "Consider turning off the AC";
      statusTone = "warn";
    } else if (tempDiff > 0) {
      setpointStatusText = `${tempDiff}°C cooler than outdoor air`;
      statusTone = "cooling";
    } else {
      setpointStatusText = "Matches outdoor air temperature";
      statusTone = "cooling";
    }
    if (!isTurnOffSuggested && rec.personalBiasC !== 0) {
      setpointStatusText += " · personally calibrated";
    }
  }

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

  async function handleFeedback(rating: ComfortRating) {
    setFbBusy(true);
    setFbNotice(null);
    try {
      const res = await submitComfortFeedback(
        {
          outdoor_temp: controls.outdoorTemp,
          humidity: controls.humidity,
          mode: controls.mode,
          predicted_setpoint: rec.setpoint,
          rating,
        },
        auth.accessToken,
      );
      setLastRating(rating);
      dispatch({ type: "feedback/bump" });
      const biasTxt =
        res.personal_bias_c === 0
          ? "Preference saved"
          : `Preference saved (calibration ${res.personal_bias_c > 0 ? "+" : ""}${res.personal_bias_c}°C)`;
      setFbNotice({ text: biasTxt, tone: "ok" });
    } catch {
      setFbNotice({ text: "API connection required for calibration", tone: "error" });
    } finally {
      setFbBusy(false);
    }
  }

  async function handleResetCalibration() {
    setFbBusy(true);
    setFbNotice(null);
    try {
      await resetComfortFeedback(auth.accessToken);
      setLastRating(null);
      dispatch({ type: "feedback/bump" });
      setFbNotice({ text: "Calibration reset to default", tone: "ok" });
    } catch {
      setFbNotice({ text: "Failed to reset calibration", tone: "error" });
    } finally {
      setFbBusy(false);
    }
  }

  function handleCityChange(nextCity: string) {
    dispatch({ type: "city/set", city: nextCity });
    setSimMode(false);
    if (auth.accessToken) {
      void savePreferences(auth.accessToken, { preferred_city: nextCity })
        .then(() => dispatch({ type: "prefs/synced", city: nextCity }))
        .catch(() => {});
    }
  }

  return (
    <main id="main-content" className={styles.main}>
      <div className="container">
        <h1 className="visually-hidden">ComfyAir Dashboard</h1>

        <div className={styles.dashboardGrid}>
          <section aria-labelledby="section-setpoint" className={styles.setpointCol}>
            <div className={styles.setpointHeadingRow}>
              <h2 id="section-setpoint" className={styles.blockLabel}>
                Setpoint
              </h2>
              <span className={styles.statusBeacon} data-tone={statusTone} aria-hidden="true" />
              {controls.power && (predicting || weather.status === "loading") ? (
                <span className={styles.updatingTag}>Updating...</span>
              ) : null}
            </div>

            <p
              key={controls.power ? rec.setpoint : "off"}
              className={styles.setpointValue}
              data-off={controls.power ? undefined : ""}
            >
              {controls.power ? rec.setpoint : "--"}
              <span className={styles.setpointUnit}>°C</span>
            </p>

            <div className={styles.controlRow}>
              <fieldset
                className={styles.modeField}
                data-off={controls.power ? undefined : ""}
              >
                <legend className="visually-hidden">Mode</legend>
                <div role="radiogroup" aria-label="Mode" className={styles.segmented}>
                  {MODES.map((m) => (
                    <label
                      key={m}
                      className={styles.segmentOption}
                      data-checked={m === controls.mode ? "" : undefined}
                    >
                      <input
                        type="radio"
                        name="dash-mode"
                        value={m}
                        checked={m === controls.mode}
                        onChange={() => dispatch({ type: "mode/set", mode: m })}
                        className={styles.radioInput}
                      />
                      {MODE_LABEL[m]}
                    </label>
                  ))}
                </div>
              </fieldset>

              <button
                type="button"
                className={styles.powerButton}
                aria-pressed={controls.power}
                onClick={() => dispatch({ type: "power/toggle" })}
              >
                {controls.power ? "Turn Off" : "Turn On"}
              </button>
            </div>

            <p
              className={styles.modelNote}
              data-warn={isTurnOffSuggested ? "" : undefined}
            >
              {setpointStatusText}
            </p>

            {controls.power && link !== "offline" ? (
              <div className={styles.feedbackSection}>
                <div className={styles.feedbackHeader}>
                  <span className={styles.feedbackLabel}>How does this feel?</span>
                  {rec.feedbackCount > 0 ? (
                    <button
                      type="button"
                      className={styles.resetButton}
                      disabled={fbBusy}
                      onClick={handleResetCalibration}
                    >
                      Reset calibration
                    </button>
                  ) : null}
                </div>

                <div className={styles.feedbackRow}>
                  {FEEDBACK_OPTIONS.map((opt) => (
                    <button
                      key={opt.rating}
                      type="button"
                      className={styles.feedbackBtn}
                      data-active={lastRating === opt.rating ? "" : undefined}
                      disabled={fbBusy}
                      onClick={() => handleFeedback(opt.rating)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {fbNotice ? (
                  <p className={styles.feedbackNote} data-tone={fbNotice.tone}>
                    {fbNotice.text}
                  </p>
                ) : null}
              </div>
            ) : null}

            <p className="visually-hidden" aria-live="polite" aria-atomic="true">
              {controls.power
                ? `Setpoint ${rec.setpoint} degrees Celsius, ${MODE_LABEL[controls.mode]} mode.`
                : "AC is turned off."}
            </p>
          </section>

          <section aria-labelledby="section-cuaca" className={styles.weatherCol}>
            <div className={styles.weatherHeader}>
              <h2 id="section-cuaca" className={styles.blockLabel}>
                Weather
              </h2>

              <div className={styles.weatherActions}>
                {controls.touched ? (
                  <button
                    type="button"
                    className={styles.resetButton}
                    onClick={() => {
                      dispatch({ type: "weather/reset" });
                      setSimMode(false);
                    }}
                  >
                    Reset
                  </button>
                ) : weather.status === "sample" ? (
                  <span className={styles.sampleTag}>Sample</span>
                ) : null}

                <button
                  type="button"
                  className={styles.simToggle}
                  aria-pressed={simMode}
                  onClick={() => setSimMode((prev) => !prev)}
                >
                  {simMode ? "Done" : "Simulate"}
                </button>

                <select
                  aria-label="Select city"
                  className={styles.citySelect}
                  value={city}
                  onChange={(e) => handleCityChange(e.target.value)}
                >
                  {cities.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <CelestialArc {...arcProps} />

            {simMode ? (
              <div className={styles.timeSimBox}>
                <div className={styles.timeSimHeader}>
                  <label htmlFor="sim-time-slider" className={styles.metricLabel}>
                    Simulated Time
                  </label>
                  <span className={styles.timeSimReadout}>
                    {formatMinutesHHMM(activeTimeMinutes)} WIB
                  </span>
                </div>
                <input
                  id="sim-time-slider"
                  type="range"
                  min={0}
                  max={1425}
                  step={15}
                  value={activeTimeMinutes}
                  onChange={(e) =>
                    dispatch({ type: "time/set", minutes: Number(e.target.value) })
                  }
                  className={styles.timeSlider}
                />
                <div className={styles.presetRow}>
                  {TIME_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className={styles.presetBtn}
                      data-active={controls.simulatedMinutes === preset.minutes ? "" : undefined}
                      onClick={() => dispatch({ type: "time/set", minutes: preset.minutes })}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className={styles.metricRows}>
              <div className={styles.metricRow}>
                <div className={styles.metricReadout}>
                  <span className={styles.metricLabel} id="label-sim-temp">
                    Outdoor Temp
                  </span>
                  <output className={styles.metricValue}>{controls.outdoorTemp}°C</output>
                </div>
                {simMode ? (
                  <div className={styles.simMetricControls}>
                    <input
                      type="range"
                      aria-label="Adjust simulated outdoor temperature"
                      min={OUTDOOR.min}
                      max={OUTDOOR.max}
                      step={OUTDOOR.step}
                      value={controls.outdoorTemp}
                      onChange={(e) =>
                        dispatch({ type: "temp/set", value: Number(e.target.value) })
                      }
                      className={styles.simInlineSlider}
                    />
                    <div className={styles.stepper} role="group" aria-labelledby="label-sim-temp">
                      <button
                        type="button"
                        className={styles.stepButton}
                        aria-label="Decrease outdoor temperature by 1 degree"
                        aria-disabled={atMinTemp}
                        onClick={() => {
                          if (!atMinTemp) dispatch({ type: "temp/step", delta: -1 });
                        }}
                      >
                        −
                      </button>
                      <button
                        type="button"
                        className={styles.stepButton}
                        aria-label="Increase outdoor temperature by 1 degree"
                        aria-disabled={atMaxTemp}
                        onClick={() => {
                          if (!atMaxTemp) dispatch({ type: "temp/step", delta: 1 });
                        }}
                      >
                        +
                      </button>
                    </div>
                  </div>
                ) : (
                  <span className={styles.liveSource}>
                    {controls.touched
                      ? "Manual simulation"
                      : weather.status === "live"
                        ? "Open-Meteo live"
                        : "Loading..."}
                  </span>
                )}
              </div>

              <div className={styles.metricRow}>
                <div className={styles.metricReadout}>
                  <span className={styles.metricLabel} id="label-sim-humidity">
                    Humidity
                  </span>
                  <output className={styles.metricValue}>{controls.humidity}%</output>
                </div>
                {simMode ? (
                  <div className={styles.simMetricControls}>
                    <input
                      type="range"
                      aria-label="Adjust simulated humidity"
                      min={HUMIDITY.min}
                      max={HUMIDITY.max}
                      step={HUMIDITY.step}
                      value={controls.humidity}
                      onChange={(e) =>
                        dispatch({ type: "humidity/set", value: Number(e.target.value) })
                      }
                      className={styles.simInlineSlider}
                    />
                    <div
                      className={styles.stepper}
                      role="group"
                      aria-labelledby="label-sim-humidity"
                    >
                      <button
                        type="button"
                        className={styles.stepButton}
                        aria-label="Decrease humidity by 5 percent"
                        aria-disabled={atMinHum}
                        onClick={() => {
                          if (!atMinHum) dispatch({ type: "humidity/step", delta: -5 });
                        }}
                      >
                        −
                      </button>
                      <button
                        type="button"
                        className={styles.stepButton}
                        aria-label="Increase humidity by 5 percent"
                        aria-disabled={atMaxHum}
                        onClick={() => {
                          if (!atMaxHum) dispatch({ type: "humidity/step", delta: 5 });
                        }}
                      >
                        +
                      </button>
                    </div>
                  </div>
                ) : (
                  <span className={styles.liveSource}>Heat index {rec.heatIndexC}°C</span>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
