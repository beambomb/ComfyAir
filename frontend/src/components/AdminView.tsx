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
  { id: "all", label: "All" },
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
          text: err instanceof Error ? err.message : "Failed to load user list",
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
          text: err instanceof Error ? err.message : "Failed to load savings logs",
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
        text: err instanceof Error ? err.message : "Failed to refresh admin data",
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
      setNotice({ text: `User ${target.name} deleted`, tone: "ok" });
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : "Failed to delete user",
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
            <h1 className={styles.deniedTitle}>Administrator access only</h1>
            <p className={styles.deniedText}>
              This page is only available to accounts with the administrator role.
            </p>
            <Link href="/" className={styles.backBtn}>
              Back to Dashboard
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
            <h1 className={styles.heading}>Admin Console</h1>
            <p className={styles.subdesc}>
              Monitor savings logs across all users and manage registered accounts.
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
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        <dl className={styles.summaryGrid}>
          <div className={styles.summaryItem}>
            <dt>Registered Users</dt>
            <dd>{userList.length}</dd>
          </div>
          <div className={styles.summaryItem}>
            <dt>Shown Logs</dt>
            <dd>{logList.length}</dd>
          </div>
          <div className={styles.summaryItem}>
            <dt>Total Saved</dt>
            <dd className={styles.accentVal}>{formatRupiah(shownSavedTotal)}</dd>
          </div>
        </dl>

        <section aria-labelledby="admin-users-heading" className={styles.section}>
          <h2 id="admin-users-heading" className={styles.subheading}>
            Users
          </h2>

          {users === null ? (
            <p className={styles.emptyText}>Loading users...</p>
          ) : userList.length === 0 ? (
            <p className={styles.emptyText}>No registered users yet.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">User</th>
                    <th scope="col">Email</th>
                    <th scope="col">Preferences</th>
                    <th scope="col">Logs</th>
                    <th scope="col">Total Saved</th>
                    <th scope="col">
                      <span className="visually-hidden">Actions</span>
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
                            {u.role === "admin" ? "Admin" : "User"}
                          </span>
                          {isSelf ? <span className={styles.selfTag}>(You)</span> : null}
                        </td>
                        <td className={styles.mutedCell}>{u.email}</td>
                        <td className={styles.mutedCell}>
                          {u.preferred_city} · {u.ac_power_pk} PK
                        </td>
                        <td>{u.savings_log_count} logs</td>
                        <td className={styles.savedCell}>{formatRupiah(u.total_saved_idr)}</td>
                        <td className={styles.actionCell}>
                          <div className={styles.rowActions}>
                            <button
                              type="button"
                              className={styles.inspectBtn}
                              onClick={() => handleInspectUserLogs(u.user_id)}
                            >
                              View logs
                            </button>
                            {isSelf ? (
                              <span className={styles.selfActiveText}>Active account</span>
                            ) : confirmDeleteId === u.user_id ? (
                              <span className={styles.confirmRow}>
                                <button
                                  type="button"
                                  className={styles.confirmDeleteBtn}
                                  disabled={deletingId === u.user_id}
                                  onClick={() => void handleDeleteUser(u)}
                                >
                                  {deletingId === u.user_id ? "Deleting..." : "Confirm"}
                                </button>
                                <button
                                  type="button"
                                  className={styles.cancelDeleteBtn}
                                  disabled={deletingId === u.user_id}
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  Cancel
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                className={styles.deleteBtn}
                                disabled={deletingId === u.user_id}
                                onClick={() => setConfirmDeleteId(u.user_id)}
                              >
                                Delete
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
              User Savings Logs
            </h2>

            <div className={styles.filterBar}>
              <select
                aria-label="Filter users"
                className={styles.userSelect}
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
              >
                <option value="others">All other users</option>
                <option value="all">All users</option>
                {userList.map((u) => (
                  <option key={u.user_id} value={u.user_id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>

              <div role="radiogroup" aria-label="Filter period" className={styles.periodSegmented}>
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
            <p className={styles.emptyText}>Loading savings logs...</p>
          ) : logList.length === 0 ? (
            <p className={styles.emptyText}>No savings logs found for this filter.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">User</th>
                    <th scope="col">Date</th>
                    <th scope="col">20°C Baseline</th>
                    <th scope="col">Optimal</th>
                    <th scope="col">Savings</th>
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
