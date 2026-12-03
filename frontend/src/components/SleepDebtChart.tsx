"use client";

import styles from "./SleepView.module.css";

type Props = {
  targetHours: number;
  plannedHours: number;
};

export default function SleepDebtChart({ targetHours, plannedHours }: Props) {
  const axisMax = Math.max(10, targetHours + 1.5, plannedHours + 0.5);
  const toPct = (val: number) =>
    `${Math.max(0, Math.min(100, (val / axisMax) * 100)).toFixed(1)}%`;

  const gap = Math.round((plannedHours - targetHours) * 10) / 10;

  const statusText =
    Math.abs(gap) < 0.05
      ? "on target"
      : gap < 0
        ? `${Math.abs(gap).toFixed(1)} hrs short`
        : `+${gap.toFixed(1)} hrs surplus`;

  return (
    <div className={styles.debtVisualWrap}>
      <div className={styles.debtVisualHeader}>
        <span className={styles.chartCaption}>Schedule vs Target</span>
        <span className={styles.debtTargetTag}>
          Target {targetHours.toFixed(1)} hrs
        </span>
      </div>

      <div className={styles.bulletRow}>
        <div className={styles.bulletLabelRow}>
          <span>Tonight&apos;s schedule</span>
          <strong>
            {plannedHours.toFixed(1)} hrs · {statusText}
          </strong>
        </div>
        <div className={styles.bulletTrack}>
          {gap < 0 && (
            <div
              className={styles.deficitGhost}
              style={{
                left: toPct(plannedHours),
                width: toPct(Math.abs(gap)),
              }}
            />
          )}
          <div
            className={styles.bulletFillAccent}
            style={{ width: toPct(plannedHours) }}
          />
          <div
            className={styles.targetGuideLine}
            style={{ left: toPct(targetHours) }}
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  );
}
