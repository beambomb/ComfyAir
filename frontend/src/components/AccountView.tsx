"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  fetchComfortFeedback,
  fetchModelInfo,
  logoutUser,
  type ComfortFeedbackSummary,
  type ModelInfo,
} from "@/lib/api";
import { formatRupiah } from "@/lib/comfort";
import {
  AUTH_STORAGE_KEY,
  kwToPk,
  useComfortDispatch,
  useComfortState,
} from "./ComfortProvider";
import styles from "./AccountView.module.css";

export default function AccountView() {
  const {
    city,
    controls,
    auth,
    wsConnected,
    feedbackVersion,
    health,
    backendOffline,
  } = useComfortState();
  const dispatch = useComfortDispatch();

  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null);
  const [feedback, setFeedback] = useState<ComfortFeedbackSummary | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchModelInfo(controller.signal)
      .then((m) => {
        if (!controller.signal.aborted) setModelInfo(m);
      })
      .catch(() => {});

    return () => controller.abort();
  }, []);

  useEffect(() => {
    let active = true;
    fetchComfortFeedback(auth.accessToken)
      .then((fb) => {
        if (active) setFeedback(fb);
      })
      .catch(() => {
        if (active) setFeedback(null);
      });
    return () => {
      active = false;
    };
  }, [auth.accessToken, feedbackVersion]);

  async function handleLogout() {
    await logoutUser(auth.refreshToken);
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    dispatch({ type: "auth/logout" });
  }

  const calibrationText =
    feedback && feedback.feedback_count > 0
      ? `${feedback.personal_bias_c > 0 ? "+" : ""}${feedback.personal_bias_c}°C (${feedback.feedback_count} responses)`
      : "Default";

  return (
    <main id="main-content" className={styles.main}>
      <div className="container">
        <section aria-labelledby="account-heading" className={styles.accountSection}>
          <div className={styles.sectionHeader}>
            <h1 id="account-heading" className={styles.heading}>
              Account
            </h1>
            {auth.status === "authenticated" ? (
              <div className={styles.headerActions}>
                {auth.user?.role === "admin" ? (
                  <Link href="/admin" className={styles.adminLinkBtn}>
                    Admin Console
                  </Link>
                ) : null}
                <button type="button" className={styles.logoutBtn} onClick={handleLogout}>
                  Sign Out
                </button>
              </div>
            ) : null}
          </div>

          {auth.status === "authenticated" && auth.user ? (
            <dl className={styles.profileList}>
              <div className={styles.profileRow}>
                <dt>Name</dt>
                <dd>{auth.user.name}</dd>
              </div>
              <div className={styles.profileRow}>
                <dt>Email</dt>
                <dd>{auth.user.email}</dd>
              </div>
              <div className={styles.profileRow}>
                <dt>Role</dt>
                <dd>{auth.user.role === "admin" ? "Administrator" : "User"}</dd>
              </div>
              <div className={styles.profileRow}>
                <dt>City</dt>
                <dd>{city}</dd>
              </div>
              <div className={styles.profileRow}>
                <dt>AC Capacity</dt>
                <dd>{kwToPk(controls.acPowerKw)} PK</dd>
              </div>
              <div className={styles.profileRow}>
                <dt>Electricity rate</dt>
                <dd>{formatRupiah(controls.tariffPerKwh)}/kWh</dd>
              </div>
            </dl>
          ) : (
            <div className={styles.guestCard}>
              <h2 className={styles.guestTitle}>Not signed in</h2>
              <p className={styles.guestText}>
                Sign in or create an account to sync your AC profile, personal temperature
                calibration, and energy savings history.
              </p>
              <Link href="/login?next=/akun" className={styles.guestLoginBtn}>
                Sign In or Register
              </Link>
            </div>
          )}
        </section>

        <section aria-labelledby="system-heading" className={styles.systemSection}>
          <h2 id="system-heading" className={styles.subheading}>
            System Information
          </h2>

          <div className={styles.pillarGrid}>
            <div className={styles.pillarCol}>
              <h3 className={styles.pillarTitle}>Network</h3>
              <dl className={styles.kvList}>
                <div className={styles.kvRow}>
                  <dt>API</dt>
                  <dd className={health ? styles.accentVal : undefined}>
                    {health
                      ? `Connected (${health.latencyMs} ms)`
                      : backendOffline
                        ? "Offline"
                        : "Checking"}
                  </dd>
                </div>
                <div className={styles.kvRow}>
                  <dt>WebSocket</dt>
                  <dd className={wsConnected ? styles.accentVal : undefined}>
                    {wsConnected ? "Active" : "Inactive"}
                  </dd>
                </div>
                <div className={styles.kvRow}>
                  <dt>Client IP</dt>
                  <dd>{health?.client_ip ?? "-"}</dd>
                </div>
              </dl>
            </div>

            <div className={styles.pillarCol}>
              <h3 className={styles.pillarTitle}>Cloud</h3>
              <dl className={styles.kvList}>
                <div className={styles.kvRow}>
                  <dt>Database</dt>
                  <dd>{health?.storage_backend ?? "-"}</dd>
                </div>
                <div className={styles.kvRow}>
                  <dt>Server</dt>
                  <dd>{health?.server_hostname ?? "-"}</dd>
                </div>
                <div className={styles.kvRow}>
                  <dt>Weather</dt>
                  <dd>Open-Meteo HTTPS</dd>
                </div>
              </dl>
            </div>

            <div className={styles.pillarCol}>
              <h3 className={styles.pillarTitle}>ML Model</h3>
              <dl className={styles.kvList}>
                <div className={styles.kvRow}>
                  <dt>Algorithm</dt>
                  <dd className={modelInfo?.loaded ? styles.accentVal : undefined}>
                    {modelInfo?.model_name ?? "-"}
                  </dd>
                </div>
                <div className={styles.kvRow}>
                  <dt>Calibration</dt>
                  <dd>{calibrationText}</dd>
                </div>
                <div className={styles.kvRow}>
                  <dt>Evaluation</dt>
                  <dd>
                    {modelInfo?.cv_r2_mean != null && modelInfo?.test_mae != null
                      ? `CV R² ${modelInfo.cv_r2_mean} (MAE ${modelInfo.test_mae}°C)`
                      : "-"}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
