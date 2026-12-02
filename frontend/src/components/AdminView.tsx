"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  deleteAdminUser,
  fetchAdminSavingsLogs,
  fetchAdminUsers,
  type AdminSavingsLogItem,
  type AdminUserSummary,
} from "@/lib/api";
import { PERIODS, formatKwh, formatRupiah, type PeriodId } from "@/lib/comfort";
import { useComfortState } from "./ComfortProvider";
import styles from "./AdminView.module.css";

type AdminPeriod = "all" | PeriodId;

const PERIOD_OPTIONS: readonly { id: AdminPeriod; label: string }[] = [
  { id: "all", label: "Semua" },
  ...PERIODS.map((p) => ({ id: p.id, label: p.label })),
];

function buildLogQuery(periodFilter: AdminPeriod, userFilter: string) {
  const options: { period?: PeriodId; userId?: string; excludeSelf?: boolean } = {};
  if (periodFilter !== "all") options.period = periodFilter;
  if (userFilter === "others") {
    options.excludeSelf = true;
  } else if (userFilter !== "all") {
    options.userId = userFilter;
  }
  return options;
}

export default function AdminView() {
  const { auth } = useComfortState();
  const isAdmin = auth.status === "authenticated" && auth.user?.role === "admin";
  const token = auth.accessToken;
  const selfUserId = auth.user?.user_id ?? null;

  const [users, setUsers] = useState<AdminUserSummary[] | null>(null);
  const [logs, setLogs] = useState<AdminSavingsLogItem[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [userFilter, setUserFilter] = useState<string>("others");
  const [periodFilter, setPeriodFilter] = useState<AdminPeriod>("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "error" } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(id);
  }, [notice]);

  useEffect(() => {
    if (!token || !isAdmin) return;
    let active = true;
    fetchAdminUsers(token)
      .then((rows) => {
        if (active) setUsers(rows);
      })
      .catch((err) => {
        if (!active) return;
        setUsers((prev) => prev ?? []);
        setNotice({
          text: err instanceof Error ? err.message : "Gagal memuat daftar pengguna",
          tone: "error",
        });
      });
    return () => {
      active = false;
    };
  }, [token, isAdmin]);

  useEffect(() => {
    if (!token || !isAdmin) return;
    let active = true;
    fetchAdminSavingsLogs(token, buildLogQuery(periodFilter, userFilter))
      .then((rows) => {
        if (active) setLogs(rows);
      })
      .catch((err) => {
        if (!active) return;
        setLogs((prev) => prev ?? []);
        setNotice({
          text: err instanceof Error ? err.message : "Gagal memuat log penghematan",
          tone: "error",
        });
      });
    return () => {
      active = false;
    };
  }, [token, isAdmin, periodFilter, userFilter]);

  async function handleRefresh() {
    if (!token || !isAdmin) return;
    setNotice(null);
    setRefreshing(true);
    try {
      const [userRows, logRows] = await Promise.all([
        fetchAdminUsers(token),
        fetchAdminSavingsLogs(token, buildLogQuery(periodFilter, userFilter)),
      ]);
      setUsers(userRows);
      setLogs(logRows);
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : "Gagal memuat ulang data admin",
        tone: "error",
      });
    } finally {
      setRefreshing(false);
    }
  }

  async function handleDeleteUser(target: AdminUserSummary) {
    if (!token || !isAdmin) return;
    setDeletingId(target.user_id);
    setNotice(null);
    try {
      await deleteAdminUser(token, target.user_id);
      setUsers((prev) => (prev ?? []).filter((u) => u.user_id !== target.user_id));
      setLogs((prev) => (prev ?? []).filter((l) => l.user_id !== target.user_id));
      if (userFilter === target.user_id) {
        setUserFilter("others");
      }
      setConfirmDeleteId(null);
      setNotice({ text: `Pengguna ${target.name} dihapus`, tone: "ok" });
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : "Gagal menghapus pengguna",
        tone: "error",
      });
    } finally {
      setDeletingId(null);
    }
  }

  function handleInspectUserLogs(userId: string) {
    setUserFilter(userId);
    const el = document.getElementById("admin-logs-section");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (!isAdmin) {
    return (
      <main id="main-content" className={styles.main}>
        <div className="container">
          <div className={styles.deniedCard}>
            <h1 className={styles.deniedTitle}>Akses khusus administrator</h1>
            <p className={styles.deniedText}>
              Halaman ini hanya tersedia untuk akun dengan peran administrator.
            </p>
            <Link href="/" className={styles.backBtn}>
              Kembali ke Dasbor
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const userList = users ?? [];
  const logList = logs ?? [];
  const shownSavedTotal = logList.reduce((acc, row) => acc + row.saved_cost_idr, 0);

  return (
    <main id="main-content" className={styles.main}>
      <div className="container">
        <div className={styles.topRow}>
          <div>
            <h1 className={styles.heading}>Panel Admin</h1>
            <p className={styles.subdesc}>
              Pantau log penghematan seluruh pengguna dan kelola akun terdaftar.
            </p>
          </div>

          <div className={styles.topActions}>
            {notice ? (
              <span className={styles.notice} data-tone={notice.tone}>
                {notice.text}
              </span>
            ) : null}
            <button
              type="button"
              className={styles.refreshBtn}
              disabled={refreshing}
              onClick={() => void handleRefresh()}
            >
              {refreshing ? "Memuat..." : "Muat ulang"}
            </button>
          </div>
        </div>

        <dl className={styles.summaryGrid}>
          <div className={styles.summaryItem}>
            <dt>Pengguna Terdaftar</dt>
            <dd>{userList.length}</dd>
          </div>
          <div className={styles.summaryItem}>
            <dt>Log Ditampilkan</dt>
            <dd>{logList.length}</dd>
          </div>
          <div className={styles.summaryItem}>
            <dt>Total Hemat</dt>
            <dd className={styles.accentVal}>{formatRupiah(shownSavedTotal)}</dd>
          </div>
        </dl>

        <section aria-labelledby="admin-users-heading" className={styles.section}>
          <h2 id="admin-users-heading" className={styles.subheading}>
            Daftar Pengguna
          </h2>

          {users === null ? (
            <p className={styles.emptyText}>Memuat pengguna...</p>
          ) : userList.length === 0 ? (
            <p className={styles.emptyText}>Belum ada pengguna terdaftar.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Pengguna</th>
                    <th scope="col">Email</th>
                    <th scope="col">Preferensi</th>
                    <th scope="col">Log</th>
                    <th scope="col">Total Hemat</th>
                    <th scope="col">
                      <span className="visually-hidden">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {userList.map((u) => {
                    const isSelf = u.user_id === selfUserId;
                    return (
                      <tr key={u.user_id}>
                        <td>
                          <span className={styles.userName}>{u.name}</span>
                          <span
                            className={styles.rolePill}
                            data-role={u.role === "admin" ? "admin" : "user"}
                          >
                            {u.role === "admin" ? "Admin" : "Pengguna"}
                          </span>
                          {isSelf ? <span className={styles.selfTag}>(Anda)</span> : null}
                        </td>
                        <td className={styles.mutedCell}>{u.email}</td>
                        <td className={styles.mutedCell}>
                          {u.preferred_city} · {u.ac_power_pk} PK
                        </td>
                        <td>{u.savings_log_count} catatan</td>
                        <td className={styles.savedCell}>{formatRupiah(u.total_saved_idr)}</td>
                        <td className={styles.actionCell}>
                          <div className={styles.rowActions}>
                            <button
                              type="button"
                              className={styles.inspectBtn}
                              onClick={() => handleInspectUserLogs(u.user_id)}
                            >
                              Lihat log
                            </button>
                            {isSelf ? (
                              <span className={styles.selfActiveText}>Akun aktif</span>
                            ) : confirmDeleteId === u.user_id ? (
                              <span className={styles.confirmRow}>
                                <button
                                  type="button"
                                  className={styles.confirmDeleteBtn}
                                  disabled={deletingId === u.user_id}
                                  onClick={() => void handleDeleteUser(u)}
                                >
                                  {deletingId === u.user_id ? "Menghapus..." : "Yakin"}
                                </button>
                                <button
                                  type="button"
                                  className={styles.cancelDeleteBtn}
                                  disabled={deletingId === u.user_id}
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  Batal
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                className={styles.deleteBtn}
                                disabled={deletingId === u.user_id}
                                onClick={() => setConfirmDeleteId(u.user_id)}
                              >
                                Hapus
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          id="admin-logs-section"
          aria-labelledby="admin-logs-heading"
          className={styles.section}
        >
          <div className={styles.logsHeader}>
            <h2 id="admin-logs-heading" className={styles.subheading}>
              Log Penghematan Pengguna
            </h2>

            <div className={styles.filterBar}>
              <select
                aria-label="Filter pengguna"
                className={styles.userSelect}
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
              >
                <option value="others">Semua pengguna lain</option>
                <option value="all">Semua pengguna</option>
                {userList.map((u) => (
                  <option key={u.user_id} value={u.user_id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>

              <div role="radiogroup" aria-label="Filter periode" className={styles.periodSegmented}>
                {PERIOD_OPTIONS.map((p) => (
                  <label
                    key={p.id}
                    className={styles.periodOption}
                    data-checked={p.id === periodFilter ? "" : undefined}
                  >
                    <input
                      type="radio"
                      name="admin-logs-period"
                      value={p.id}
                      checked={p.id === periodFilter}
                      onChange={() => setPeriodFilter(p.id)}
                      className={styles.radioInput}
                    />
                    {p.label}
                  </label>
                ))}
              </div>
            </div>
          </div>

          {logs === null ? (
            <p className={styles.emptyText}>Memuat log penghematan...</p>
          ) : logList.length === 0 ? (
            <p className={styles.emptyText}>Belum ada catatan penghematan untuk filter ini.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Pengguna</th>
                    <th scope="col">Tanggal</th>
                    <th scope="col">Dasar 20°C</th>
                    <th scope="col">Optimal</th>
                    <th scope="col">Penghematan</th>
                  </tr>
                </thead>
                <tbody>
                  {logList.map((row) => (
                    <tr key={row.log_id}>
                      <td>
                        <div className={styles.logUserCell}>
                          <span className={styles.logUserName}>{row.user_name}</span>
                          <span className={styles.logUserEmail}>{row.user_email}</span>
                        </div>
                      </td>
                      <td>{row.log_date}</td>
                      <td>{formatKwh(row.estimated_kwh_baseline)}</td>
                      <td>{formatKwh(row.estimated_kwh_optimized)}</td>
                      <td className={styles.savedCell}>{formatRupiah(row.saved_cost_idr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
