"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AC_POWER_OPTIONS,
  MODE_LABEL,
  PERIODS,
  formatKwh,
  formatPercent,
  formatRupiah,
  monthlyBill,
  type PeriodId,
} from "@/lib/comfort";
import {
  createSavingsLog,
  deleteSavingsLog,
  fetchSavingsLogs,
  savePreferences,
  type SavingsLogItem,
} from "@/lib/api";
import { kwToPk, useComfortDispatch, useComfortState } from "./ComfortProvider";
import styles from "./SavingsView.module.css";

export default function SavingsView() {
  const { city, controls, auth, recommendation: rec, savedPrefs } = useComfortState();
  const dispatch = useComfortDispatch();

  const [period, setPeriod] = useState<PeriodId>("monthly");
  const [tariffDraft, setTariffDraft] = useState<string | null>(null);
  const [hoursDraft, setHoursDraft] = useState<string | null>(null);
  const [logs, setLogs] = useState<SavingsLogItem[]>([]);
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "error" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(id);
  }, [notice]);

  const prefsDirty =
    Math.abs(controls.acPowerKw - savedPrefs.acPowerKw) > 0.01 ||
    Math.abs(controls.tariffPerKwh - savedPrefs.tariffPerKwh) > 0.01 ||
    city !== savedPrefs.city;

  const activePeriod = PERIODS.find((p) => p.id === period) ?? PERIODS[2];
  const bill = monthlyBill(
    rec.savingsPercent,
    activePeriod.nights,
    controls.acPowerKw,
    controls.tariffPerKwh,
    controls.hoursPerNight,
  );
  const costRatioPct =
    bill.baselineRp > 0
      ? Math.max(4, Math.min(100, Math.round((bill.optimizedRp / bill.baselineRp) * 100)))
      : 100;
  const totalSavedRp = logs.reduce((acc, row) => acc + row.saved_cost_idr, 0);

  const tariffValue = tariffDraft ?? String(controls.tariffPerKwh);
  const hoursValue = hoursDraft ?? String(controls.hoursPerNight);

  useEffect(() => {
    const token = auth.accessToken;
    if (!token) return;
    let active = true;
    fetchSavingsLogs(token, period)
      .then((rows) => {
        if (active) setLogs(rows);
      })
      .catch(() => {
        if (active) setLogs([]);
      });
    return () => {
      active = false;
    };
  }, [auth.accessToken, period]);

  async function handleSavePreferences() {
    if (!auth.accessToken) return;
    setBusy(true);
    setNotice(null);
    try {
      await savePreferences(auth.accessToken, {
        ac_power_pk: kwToPk(controls.acPowerKw),
        electricity_rate_per_kwh: controls.tariffPerKwh,
        preferred_city: city,
      });
      dispatch({
        type: "prefs/synced",
        acPowerKw: controls.acPowerKw,
        tariffPerKwh: controls.tariffPerKwh,
        city,
      });
      setNotice({ text: "Pengaturan AC disimpan ke akun", tone: "ok" });
    } catch {
      setNotice({ text: "Gagal menyimpan pengaturan", tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function handleLogSavings() {
    if (!auth.accessToken) return;
    setBusy(true);
    setNotice(null);
    try {
      await createSavingsLog(auth.accessToken, {
        nights: activePeriod.nights,
        hours_per_night: controls.hoursPerNight,
        ac_power_pk: kwToPk(controls.acPowerKw),
        electricity_rate_per_kwh: controls.tariffPerKwh,
        setpoint: rec.setpoint,
      });
      const updated = await fetchSavingsLogs(auth.accessToken, period);
      setLogs(updated);
      setNotice({ text: "Penghematan dicatat ke riwayat", tone: "ok" });
    } catch {
      setNotice({ text: "Gagal mencatat penghematan", tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteLog(logId: string) {
    if (!auth.accessToken) return;
    setDeletingId(logId);
    try {
      await deleteSavingsLog(auth.accessToken, logId);
      setLogs((prev) => prev.filter((item) => item.log_id !== logId));
      setConfirmDeleteId(null);
    } catch {
      setNotice({ text: "Gagal menghapus catatan", tone: "error" });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main id="main-content" className={styles.main}>
      <div className="container">
        <div className={styles.topRow}>
          <h1 className={styles.heading}>Estimasi Penghematan Listrik</h1>

          <div role="radiogroup" aria-label="Periode" className={styles.periodSegmented}>
            {PERIODS.map((p) => (
              <label
                key={p.id}
                className={styles.periodOption}
                data-checked={p.id === period ? "" : undefined}
              >
                <input
                  type="radio"
                  name="savings-period"
                  value={p.id}
                  checked={p.id === period}
                  onChange={() => {
                    setPeriod(p.id);
                    setConfirmDeleteId(null);
                  }}
                  className={styles.radioInput}
                />
                {p.label}
              </label>
            ))}
          </div>
        </div>

        <p className={styles.desc}>
          Perkiraan biaya listrik AC selama {activePeriod.nights} malam ({controls.hoursPerNight} jam
          per malam) dibandingkan kebiasaan suhu konstan 20°C. Setiap kenaikan 1°C di atas 20°C
          diperkirakan menghemat kerja kompresor sekitar 6,5%.
        </p>

        <p className={styles.targetContext}>
          Target saat ini {rec.setpoint}°C ({city}) ·{" "}
          <Link href="/" className={styles.inlineLink}>
            Ubah di Dasbor
          </Link>
        </p>

        <div className={styles.savingsGrid}>
          <div className={styles.configCol}>
            <div className={styles.formFields}>
              <div className={styles.fieldGroup}>
                <label htmlFor="ac-power" className={styles.fieldLabel}>
                  Daya AC
                </label>
                <select
                  id="ac-power"
                  className={styles.fieldControl}
                  value={controls.acPowerKw}
                  onChange={(e) => {
                    dispatch({ type: "acPower/set", value: Number(e.target.value) });
                    setNotice(null);
                  }}
                >
                  {AC_POWER_OPTIONS.map((o) => (
                    <option key={o.kw} value={o.kw}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="ac-tariff" className={styles.fieldLabel}>
                  Tarif (Rp/kWh)
                </label>
                <input
                  id="ac-tariff"
                  className={styles.fieldControl}
                  type="number"
                  inputMode="decimal"
                  min={1}
                  step="any"
                  value={tariffValue}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setTariffDraft(raw);
                    setNotice(null);
                    const parsed = Number(raw);
                    if (raw.trim() !== "" && Number.isFinite(parsed) && parsed > 0) {
                      dispatch({ type: "tariff/set", value: parsed });
                    }
                  }}
                  onBlur={() => setTariffDraft(null)}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="ac-hours" className={styles.fieldLabel}>
                  Jam / malam
                </label>
                <input
                  id="ac-hours"
                  className={styles.fieldControl}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={24}
                  step={1}
                  value={hoursValue}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setHoursDraft(raw);
                    setNotice(null);
                    const parsed = Number(raw);
                    if (raw.trim() !== "" && Number.isFinite(parsed) && parsed >= 1 && parsed <= 24) {
                      dispatch({ type: "hours/set", value: Math.round(parsed) });
                    }
                  }}
                  onBlur={() => setHoursDraft(null)}
                />
              </div>
            </div>

            <p className={styles.baselineSummary}>
              Konsumsi dasar 20°C: {formatKwh(bill.baselineKwh)} ({activePeriod.label.toLowerCase()})
            </p>

            {auth.status === "authenticated" ? (
              <div className={styles.actionRow}>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  disabled={busy}
                  onClick={handleLogSavings}
                >
                  Catat penghematan
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  disabled={busy || !prefsDirty}
                  onClick={handleSavePreferences}
                >
                  {prefsDirty ? "Simpan pengaturan" : "Tersimpan"}
                </button>
                {notice ? (
                  <span className={styles.notice} data-tone={notice.tone}>
                    {notice.text}
                  </span>
                ) : null}
              </div>
            ) : (
              <p className={styles.guestPrompt}>
                <Link href="/login?next=/penghematan" className={styles.guestLink}>
                  Masuk
                </Link>{" "}
                untuk menyimpan pengaturan dan riwayat penghematan.
              </p>
            )}
          </div>

          <dl className={styles.costList}>
            <div className={styles.costRow}>
              <dt>Biaya di 20°C</dt>
              <dd>{formatRupiah(bill.baselineRp)}</dd>
            </div>
            <div className={styles.costRow}>
              <dt>
                Biaya di {rec.setpoint}°C (Mode {MODE_LABEL[controls.mode]})
              </dt>
              <dd>{formatRupiah(bill.optimizedRp)}</dd>
            </div>
            <div className={`${styles.costRow} ${styles.totalRow}`}>
              <dt>
                <span className={styles.totalLabel}>
                  Hemat ({activePeriod.label.toLowerCase()})
                </span>
                <span className={styles.totalPct}>{formatPercent(rec.savingsPercent)}</span>
              </dt>
              <dd className={styles.totalValue}>{formatRupiah(bill.savedRp)}</dd>
            </div>

            <div className={styles.compareBars} aria-hidden="true">
              <div className={styles.compareBarItem}>
                <div className={styles.compareBarHead}>
                  <span>Acuan 20°C</span>
                  <span>{formatRupiah(bill.baselineRp)}</span>
                </div>
                <div className={styles.compareTrack}>
                  <div className={styles.compareFillMuted} style={{ width: "100%" }} />
                </div>
              </div>
              <div className={styles.compareBarItem}>
                <div className={styles.compareBarHead}>
                  <span>Target {rec.setpoint}°C</span>
                  <span>{formatRupiah(bill.optimizedRp)}</span>
                </div>
                <div className={styles.compareTrack}>
                  <div
                    className={styles.compareFillAccent}
                    style={{ width: `${costRatioPct}%` }}
                  />
                </div>
              </div>
            </div>
          </dl>
        </div>

        {auth.status === "authenticated" ? (
          <section aria-labelledby="history-heading" className={styles.historySection}>
            <div className={styles.historyHeader}>
              <h2 id="history-heading" className={styles.historyTitle}>
                Riwayat Penghematan
              </h2>
              {logs.length > 0 ? (
                <span className={styles.historyTotal}>
                  Total hemat: <strong>{formatRupiah(totalSavedRp)}</strong>
                </span>
              ) : null}
            </div>

            {logs.length === 0 ? (
              <p className={styles.emptyText}>
                Belum ada catatan penghematan untuk periode ini.
              </p>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Tanggal</th>
                      <th scope="col">Dasar 20°C</th>
                      <th scope="col">Optimal</th>
                      <th scope="col">Penghematan</th>
                      <th scope="col">
                        <span className="visually-hidden">Aksi</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((row) => (
                      <tr key={row.log_id}>
                        <td>{row.log_date}</td>
                        <td>{formatKwh(row.estimated_kwh_baseline)}</td>
                        <td>{formatKwh(row.estimated_kwh_optimized)}</td>
                        <td className={styles.savedCell}>{formatRupiah(row.saved_cost_idr)}</td>
                        <td className={styles.actionCell}>
                          {confirmDeleteId === row.log_id ? (
                            <span className={styles.confirmRow}>
                              <button
                                type="button"
                                className={styles.confirmDeleteBtn}
                                disabled={deletingId === row.log_id}
                                onClick={() => void handleDeleteLog(row.log_id)}
                              >
                                {deletingId === row.log_id ? "Menghapus..." : "Yakin"}
                              </button>
                              <button
                                type="button"
                                className={styles.cancelDeleteBtn}
                                disabled={deletingId === row.log_id}
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Batal
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              className={styles.deleteBtn}
                              disabled={deletingId === row.log_id}
                              onClick={() => setConfirmDeleteId(row.log_id)}
                            >
                              Hapus
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : null}
      </div>
    </main>
  );
}
