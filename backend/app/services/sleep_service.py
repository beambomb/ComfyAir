"""Physiological sleep cooling curve, sleep debt metrics, and energy savings calculator."""

from __future__ import annotations

import math

from app.schemas.prediction import PredictionRequest
from app.schemas.sleep import (
    SleepCurvePoint,
    SleepCurveResponse,
    SleepDebtSummary,
    SleepScheduleRequest,
)
from app.services.ml_service import ml_service


def _parse_hhmm(value: str) -> int:
    hours, minutes = value.split(":")
    return int(hours) * 60 + int(minutes)


def _format_minutes(total_minutes: int) -> str:
    wrapped = total_minutes % 1440
    return f"{wrapped // 60:02d}.{wrapped % 60:02d}"


def compute_sleep_duration_minutes(bedtime: str, wake_time: str) -> int:
    start = _parse_hhmm(bedtime)
    end = _parse_hhmm(wake_time)
    diff = (end - start) % 1440
    if diff == 0:
        return 480
    return max(60, min(960, diff))


def compute_sleep_debt(
    planned_hours: float,
    target_sleep_hours: float,
    recent_avg_sleep_hours: float,
) -> SleepDebtSummary:
    daily_need = round(float(target_sleep_hours), 1)
    planned = round(float(planned_hours), 2)
    nightly_delta = round(planned - daily_need, 2)

    recent_deficit_per_night = max(0.0, daily_need - float(recent_avg_sleep_hours))
    weekly_debt = round(recent_deficit_per_night * 7.0, 1)

    if nightly_delta > 0.25:
        recovery_nights = math.ceil(weekly_debt / nightly_delta) if weekly_debt > 0 else 0
    elif weekly_debt > 0:
        # Assume +0.75h recovery extension per catch-up night when current plan doesn't exceed need.
        recovery_nights = math.ceil(weekly_debt / 0.75)
    else:
        recovery_nights = 0

    duration_penalty = abs(planned - daily_need) * 8.5
    debt_penalty = min(35.0, weekly_debt * 2.8)
    raw_score = 100.0 - duration_penalty - debt_penalty
    sleep_score = int(max(30, min(100, round(raw_score))))

    if weekly_debt <= 2.0 and planned >= daily_need - 0.5:
        status_label = "Ritme Optimal"
        advice = (
            "Durasi tidur cukup. Pertahankan kenaikan suhu bertahap menjelang subuh "
            "agar fase REM tetap nyenyak tanpa terbangun kedinginan."
        )
    elif weekly_debt <= 7.0:
        status_label = "Defisit Ringan"
        advice = (
            "Ada sedikit utang tidur mingguan. Turunkan suhu awal hanya 45 menit pertama "
            "untuk mempercepat kantuk, lalu biarkan suhu naik di pertengahan malam."
        )
    else:
        status_label = "Utang Tidur Tinggi"
        advice = (
            "Akumulasi kurang tidur cukup tinggi. Hindari menyetel AC 18°C semalaman karena "
            "memicu bangun kedinginan di fase REM; prioritaskan tidur 30–60 menit lebih awal."
        )

    return SleepDebtSummary(
        planned_duration_hours=planned,
        daily_need_hours=daily_need,
        nightly_delta_hours=nightly_delta,
        weekly_sleep_debt_hours=weekly_debt,
        recovery_nights_needed=recovery_nights,
        status_label=status_label,
        sleep_score=sleep_score,
        advice=advice,
    )


def generate_sleep_curve(
    req: SleepScheduleRequest,
    user_id: str | None = None,
) -> SleepCurveResponse:
    pred = ml_service.predict_setpoint(
        PredictionRequest(
            outdoor_temp=req.outdoor_temp,
            humidity=req.humidity,
            mode="SLEEP",
        ),
        user_id=user_id,
    )

    initial_temp = int(req.initial_temp_c)
    # Peak sleep setpoint honors the ML SLEEP model (+ humidity + personal bias),
    # kept at or above initial_temp so the AC ramps upward rather than cooling deeper in REM.
    peak_setpoint = int(max(initial_temp, min(27, pred.recommended_setpoint)))

    duration_min = compute_sleep_duration_minutes(req.bedtime, req.wake_time)
    duration_hours = round(duration_min / 60.0, 2)
    start_min = _parse_hhmm(req.bedtime)
    effective_pre_cool = max(0, min(int(req.pre_cool_minutes), duration_min - 1))
    onset_frac = effective_pre_cool / float(duration_min)
    deep_end = min(0.92, max(0.58, onset_frac + 0.16))
    rem_end = min(0.97, max(0.88, deep_end + 0.08))

    # Sample hourly ticks, the exact pre-cool end point, and the wake-up point cleanly.
    offset_set = set(range(0, duration_min, 60))
    offset_set.add(duration_min)
    if 0 < effective_pre_cool < duration_min:
        offset_set.add(effective_pre_cool)
    offsets = sorted(offset_set)

    points: list[SleepCurvePoint] = []
    span = float(peak_setpoint - initial_temp)

    for off in offsets:
        frac = off / float(duration_min)
        if effective_pre_cool > 0 and frac <= onset_frac + 1e-6:
            phase = "onset"
            phase_label = "Pre-cool"
            smooth_temp = float(initial_temp)
        elif frac <= deep_end:
            phase = "deep"
            phase_label = "Tidur Dalam"
            progress = (frac - onset_frac) / max(0.02, deep_end - onset_frac)
            # Smooth cosine ease up toward the sleep baseline plateau.
            eased = 0.5 - 0.5 * math.cos(math.pi * progress)
            smooth_temp = initial_temp + span * (0.85 * eased)
        elif frac < rem_end:
            phase = "rem"
            phase_label = "Fase REM"
            progress = (frac - deep_end) / max(0.02, rem_end - deep_end)
            smooth_temp = initial_temp + span * (0.85 + 0.15 * progress)
        else:
            phase = "wake"
            phase_label = "Menjelang Bangun"
            smooth_temp = float(peak_setpoint)

        target_sp = int(max(initial_temp, min(27, round(smooth_temp))))
        saving_at_point_pct = min(55.0, max(0.0, (smooth_temp - initial_temp) * 6.5))
        power_pct = round(max(45.0, 100.0 - saving_at_point_pct), 1)
        watts = int(round(float(req.ac_power_pk) * 800.0 * (power_pct / 100.0)))
        points.append(
            SleepCurvePoint(
                offset_minutes=off,
                time_label=_format_minutes(start_min + off),
                phase=phase,
                phase_label=phase_label,
                target_setpoint=target_sp,
                smooth_temp_c=round(smooth_temp, 1),
                power_pct=power_pct,
                estimated_watts=watts,
            )
        )

    # Energy comparison against keeping constant `initial_temp` all night (~6.5% saving per +1 C).
    ac_kw = float(req.ac_power_pk) * 0.8
    baseline_kwh = ac_kw * duration_hours
    avg_saving_pct = sum(
        max(0.0, (pt.target_setpoint - initial_temp) * 6.5) for pt in points
    ) / max(1, len(points))
    saved_pct = round(min(55.0, avg_saving_pct), 1)
    saved_kwh = round(baseline_kwh * (saved_pct / 100.0), 2)
    saved_idr = int(round(saved_kwh * float(req.electricity_rate_per_kwh)))

    debt_summary = compute_sleep_debt(
        planned_hours=duration_hours,
        target_sleep_hours=req.target_sleep_hours,
        recent_avg_sleep_hours=req.recent_avg_sleep_hours,
    )

    return SleepCurveResponse(
        bedtime=req.bedtime,
        wake_time=req.wake_time,
        duration_hours=duration_hours,
        initial_temp_c=initial_temp,
        pre_cool_minutes=effective_pre_cool,
        peak_setpoint_c=peak_setpoint,
        ml_model_used=pred.model_used,
        personal_bias_c=pred.personal_bias_c,
        schedule_enabled=req.schedule_enabled,
        points=points,
        savings_vs_constant_initial_kwh=saved_kwh,
        savings_vs_constant_initial_idr=saved_idr,
        savings_vs_constant_initial_pct=saved_pct,
        sleep_debt=debt_summary,
        automation_mode="Simulasi Perangkat Lunak (Siap Integrasi IoT IR Blaster)",
    )
