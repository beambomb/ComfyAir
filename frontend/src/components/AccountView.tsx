"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  fetchComfortFeedback,
  logoutUser,
  type ComfortFeedbackSummary,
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
  const { city, controls, auth, feedbackVersion } = useComfortState();
  const dispatch = useComfortDispatch();

  const [feedback, setFeedback] = useState<ComfortFeedbackSummary | null>(null);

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
              <div className={styles.profileRow}>
                <dt>Calibration</dt>
                <dd>{calibrationText}</dd>
              </div>
            </dl>
          ) : (
            <div className={styles.guestCard}>
              <h2 className={styles.guestTitle}>Not signed in</h2>
              <p className={styles.guestText}>
                Sign in to sync your AC profile and savings history.
              </p>
              <Link href="/login?next=/akun" className={styles.guestLoginBtn}>
                Sign In or Register
              </Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
