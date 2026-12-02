"""End-to-end backend API, ML calibration, auth, persistence, and WebSocket tests."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings  # noqa: E402
from app.core.storage import reset_storage  # noqa: E402
from main import app  # noqa: E402


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "SUPABASE_URL", "")
    reset_storage(db_path=tmp_path / "test_comfyair.db")
    with TestClient(app) as test_client:
        yield test_client


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_health_and_timing_header(client: TestClient):
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert "x-process-time-ms" in res.headers
    body = res.json()
    assert body["status"] == "ok"
    assert body["ml_model_loaded"] is True
    assert body["ml_model_name"] == "XGBRegressor"
    assert body["storage_backend"] in ("SQLite Lokal", "Supabase PostgreSQL")


def test_model_info_and_benchmarks(client: TestClient):
    res = client.get("/api/v1/model/info")
    assert res.status_code == 200
    info = res.json()
    assert info["loaded"] is True
    assert info["test_r2"] > 0.40
    assert info["test_mae"] < 1.0
    assert len(info["benchmarks"]) == 5


def test_ml_prediction_humidity_and_mode_sensitivity(client: TestClient):
    dry_eco = client.post(
        "/api/v1/predict",
        json={"outdoor_temp": 30.0, "humidity": 40.0, "mode": "ECO", "hour": 2},
    )
    humid_comfort = client.post(
        "/api/v1/predict",
        json={"outdoor_temp": 30.0, "humidity": 95.0, "mode": "COMFORT", "hour": 14},
    )
    assert dry_eco.status_code == 200
    assert humid_comfort.status_code == 200

    p1 = dry_eco.json()
    p2 = humid_comfort.json()
    assert 22 <= p1["recommended_setpoint"] <= 27
    assert 22 <= p2["recommended_setpoint"] <= 27
    assert p1["model_used"] == "XGBRegressor"
    assert p2["heat_index_c"] > p1["heat_index_c"]
    assert p1["raw_predicted_temp"] > p2["raw_predicted_temp"]


def test_ml_comfort_feedback_calibration_and_reset(client: TestClient):
    base_res = client.post(
        "/api/v1/predict",
        json={"outdoor_temp": 26.0, "humidity": 85.0, "mode": "SLEEP", "hour": 17},
    )
    assert base_res.status_code == 200
    base_raw = base_res.json()["raw_predicted_temp"]
    assert base_res.json()["personal_bias_c"] == 0.0
    assert base_res.json()["feedback_count"] == 0

    fb1 = client.post(
        "/api/v1/feedback",
        json={
            "outdoor_temp": 26.0,
            "humidity": 85.0,
            "mode": "SLEEP",
            "predicted_setpoint": base_res.json()["recommended_setpoint"],
            "rating": "too_cold",
        },
    )
    assert fb1.status_code == 200
    assert fb1.json()["personal_bias_c"] > 0.0
    assert fb1.json()["feedback_count"] == 1

    calibrated_res = client.post(
        "/api/v1/predict",
        json={"outdoor_temp": 26.0, "humidity": 85.0, "mode": "SLEEP", "hour": 17},
    )
    assert calibrated_res.status_code == 200
    assert calibrated_res.json()["personal_bias_c"] == fb1.json()["personal_bias_c"]
    assert calibrated_res.json()["raw_predicted_temp"] > base_raw

    summary = client.get("/api/v1/feedback")
    assert summary.status_code == 200
    assert summary.json()["feedback_count"] == 1
    assert len(summary.json()["recent"]) == 1

    reset = client.delete("/api/v1/feedback")
    assert reset.status_code == 200
    assert reset.json()["personal_bias_c"] == 0.0
    assert reset.json()["feedback_count"] == 0


def test_auth_lifecycle_and_demo_account(client: TestClient):
    bad = client.post(
        "/api/v1/auth/login",
        json={"email": "demo@comfyair.id", "password": "wrong-password"},
    )
    assert bad.status_code == 401

    demo_login = client.post(
        "/api/v1/auth/login",
        json={"email": "demo@comfyair.id", "password": "comfyair123"},
    )
    assert demo_login.status_code == 200
    assert demo_login.json()["user"]["email"] == "demo@comfyair.id"

    reg = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Tester",
            "email": "tester@ugm.ac.id",
            "password": "password123",
        },
    )
    assert reg.status_code == 201
    tokens = reg.json()
    access = tokens["access_token"]
    refresh = tokens["refresh_token"]

    me = client.get("/api/v1/auth/me", headers=_auth_headers(access))
    assert me.status_code == 200
    assert me.json()["email"] == "tester@ugm.ac.id"

    assert client.get("/api/v1/auth/me").status_code == 401

    ref = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
    assert ref.status_code == 200
    new_refresh = ref.json()["refresh_token"]
    assert new_refresh != refresh
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": refresh}).status_code == 401

    out = client.post("/api/v1/auth/logout", json={"refresh_token": new_refresh})
    assert out.status_code == 200
    assert (
        client.post("/api/v1/auth/refresh", json={"refresh_token": new_refresh}).status_code
        == 401
    )


def test_preferences_and_savings_logs(client: TestClient):
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "demo@comfyair.id", "password": "comfyair123"},
    )
    token = login.json()["access_token"]
    headers = _auth_headers(token)

    pref_get = client.get("/api/v1/preferences", headers=headers)
    assert pref_get.status_code == 200
    assert pref_get.json()["preferred_city"] == "Yogyakarta"

    pref_put = client.put(
        "/api/v1/preferences",
        headers=headers,
        json={"ac_power_pk": 1.5, "electricity_rate_per_kwh": 1699.5, "preferred_city": "Jakarta"},
    )
    assert pref_put.status_code == 200
    assert pref_put.json()["ac_power_pk"] == 1.5
    assert pref_put.json()["preferred_city"] == "Jakarta"

    created = client.post(
        "/api/v1/savings/logs",
        headers=headers,
        json={
            "nights": 30,
            "hours_per_night": 8,
            "ac_power_pk": 1.0,
            "electricity_rate_per_kwh": 1444.7,
            "setpoint": 27,
        },
    )
    assert created.status_code == 201
    log_id = created.json()["log_id"]
    assert created.json()["saved_cost_idr"] == 126209

    listed = client.get("/api/v1/savings/logs?period=monthly", headers=headers)
    assert listed.status_code == 200
    assert any(row["log_id"] == log_id for row in listed.json())

    deleted = client.delete(f"/api/v1/savings/logs/{log_id}", headers=headers)
    assert deleted.status_code == 200


def test_weather_cities_and_websocket_telemetry(client: TestClient):
    cities = client.get("/api/v1/weather/cities")
    assert cities.status_code == 200
    names = [c["name"] for c in cities.json()["cities"]]
    assert "Yogyakarta" in names and "Jakarta" in names

    bad_city = client.get("/api/v1/weather?city=Atlantis")
    assert bad_city.status_code == 404

    with client.websocket_connect("/api/v1/ws/telemetry") as ws:
        welcome = ws.receive_json()
        assert welcome["type"] == "welcome"
        ws.send_json({"type": "ping"})
        pong = ws.receive_json()
        assert pong["type"] == "pong"


def test_extreme_outdoor_heat_does_not_raise_setpoint(client: TestClient):
    at_30 = client.post(
        "/api/v1/predict",
        json={"outdoor_temp": 30.0, "humidity": 65.0, "mode": "COMFORT", "hour": 14},
    )
    at_35 = client.post(
        "/api/v1/predict",
        json={"outdoor_temp": 35.0, "humidity": 65.0, "mode": "COMFORT", "hour": 14},
    )
    at_40 = client.post(
        "/api/v1/predict",
        json={"outdoor_temp": 40.0, "humidity": 65.0, "mode": "COMFORT", "hour": 14},
    )
    assert at_30.status_code == 200 and at_35.status_code == 200 and at_40.status_code == 200
    p30, p35, p40 = at_30.json(), at_35.json(), at_40.json()
    assert p40["raw_predicted_temp"] < p35["raw_predicted_temp"] < p30["raw_predicted_temp"]
    assert p40["recommended_setpoint"] <= p35["recommended_setpoint"] <= p30["recommended_setpoint"]


def test_demo_admin_account_and_rbac(client: TestClient):
    demo_res = client.post(
        "/api/v1/auth/login",
        json={"email": "demo@comfyair.id", "password": "comfyair123"},
    )
    assert demo_res.status_code == 200
    assert demo_res.json()["user"]["role"] == "user"
    user_token = demo_res.json()["access_token"]
    user_id = demo_res.json()["user"]["user_id"]

    admin_res = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@comfyair.id", "password": "admin123"},
    )
    assert admin_res.status_code == 200
    assert admin_res.json()["user"]["role"] == "admin"

    assert client.get("/api/v1/admin/users").status_code == 401
    assert client.get("/api/v1/admin/users", headers=_auth_headers(user_token)).status_code == 403
    assert (
        client.get("/api/v1/admin/savings/logs", headers=_auth_headers(user_token)).status_code
        == 403
    )
    assert (
        client.delete(
            f"/api/v1/admin/users/{user_id}", headers=_auth_headers(user_token)
        ).status_code
        == 403
    )


def test_admin_view_other_users_savings_and_delete_user(client: TestClient):
    demo_login = client.post(
        "/api/v1/auth/login",
        json={"email": "demo@comfyair.id", "password": "comfyair123"},
    ).json()
    demo_headers = _auth_headers(demo_login["access_token"])

    admin_login = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@comfyair.id", "password": "admin123"},
    ).json()
    admin_id = admin_login["user"]["user_id"]
    admin_headers = _auth_headers(admin_login["access_token"])

    reg = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Pengguna Baru",
            "email": "baru@comfyair.id",
            "password": "password123",
        },
    )
    assert reg.status_code == 201
    new_user = reg.json()["user"]
    new_user_id = new_user["user_id"]
    new_user_headers = _auth_headers(reg.json()["access_token"])

    for hdrs, setpoint in (
        (demo_headers, 26),
        (new_user_headers, 27),
        (admin_headers, 25),
    ):
        created = client.post(
            "/api/v1/savings/logs",
            headers=hdrs,
            json={
                "nights": 10,
                "hours_per_night": 8,
                "ac_power_pk": 1.0,
                "electricity_rate_per_kwh": 1444.7,
                "setpoint": setpoint,
            },
        )
        assert created.status_code == 201

    users_res = client.get("/api/v1/admin/users", headers=admin_headers)
    assert users_res.status_code == 200
    users = users_res.json()
    emails = {u["email"]: u for u in users}
    assert "demo@comfyair.id" in emails
    assert "admin@comfyair.id" in emails
    assert "baru@comfyair.id" in emails
    assert emails["baru@comfyair.id"]["savings_log_count"] == 1
    assert emails["baru@comfyair.id"]["total_saved_idr"] > 0

    other_logs_res = client.get(
        "/api/v1/admin/savings/logs?exclude_self=true", headers=admin_headers
    )
    assert other_logs_res.status_code == 200
    other_logs = other_logs_res.json()
    assert all(row["user_id"] != admin_id for row in other_logs)
    assert any(
        row["user_email"] == "baru@comfyair.id" and row["user_name"] == "Pengguna Baru"
        for row in other_logs
    )
    assert any(row["user_email"] == "demo@comfyair.id" for row in other_logs)

    filtered_res = client.get(
        f"/api/v1/admin/savings/logs?user_id={new_user_id}", headers=admin_headers
    )
    assert filtered_res.status_code == 200
    assert len(filtered_res.json()) == 1
    assert filtered_res.json()[0]["user_email"] == "baru@comfyair.id"

    assert (
        client.delete(f"/api/v1/admin/users/{admin_id}", headers=admin_headers).status_code
        == 400
    )
    assert (
        client.delete("/api/v1/admin/users/nonexistent-id", headers=admin_headers).status_code
        == 404
    )

    del_res = client.delete(f"/api/v1/admin/users/{new_user_id}", headers=admin_headers)
    assert del_res.status_code == 200
    assert del_res.json()["status"] == "deleted"

    users_after = client.get("/api/v1/admin/users", headers=admin_headers).json()
    assert all(u["user_id"] != new_user_id for u in users_after)

    logs_after = client.get(
        "/api/v1/admin/savings/logs?exclude_self=true", headers=admin_headers
    ).json()
    assert all(row["user_id"] != new_user_id for row in logs_after)
    assert client.get("/api/v1/auth/me", headers=new_user_headers).status_code == 401


def test_sleep_curve_and_schedule_persistence(client: TestClient):
    curve_res = client.post(
        "/api/v1/sleep/curve",
        json={
            "bedtime": "23:15",
            "wake_time": "06:15",
            "initial_temp_c": 20,
            "pre_cool_minutes": 60,
            "target_sleep_hours": 8.0,
            "recent_avg_sleep_hours": 6.5,
            "schedule_enabled": True,
            "outdoor_temp": 27.0,
            "humidity": 82.0,
            "ac_power_pk": 1.0,
            "electricity_rate_per_kwh": 1444.7,
        },
    )
    assert curve_res.status_code == 200
    curve = curve_res.json()
    assert curve["duration_hours"] == 7.0
    assert curve["initial_temp_c"] == 20
    assert curve["pre_cool_minutes"] == 60
    assert curve["peak_setpoint_c"] >= curve["initial_temp_c"]
    assert curve["ml_model_used"] == "XGBRegressor"
    assert len(curve["points"]) >= 7
    assert curve["points"][0]["phase"] == "onset"
    assert curve["points"][0]["power_pct"] == 100.0
    assert curve["points"][-1]["phase"] == "wake"
    assert curve["points"][-1]["power_pct"] < curve["points"][0]["power_pct"]
    assert curve["savings_vs_constant_initial_kwh"] > 0
    assert curve["savings_vs_constant_initial_idr"] > 0
    assert curve["sleep_debt"]["weekly_sleep_debt_hours"] == 10.5
    assert curve["sleep_debt"]["recovery_nights_needed"] > 0
    assert 30 <= curve["sleep_debt"]["sleep_score"] <= 100

    assert client.get("/api/v1/sleep/schedule").status_code == 401

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "demo@comfyair.id", "password": "comfyair123"},
    )
    assert login.status_code == 200
    headers = _auth_headers(login.json()["access_token"])

    default_sched = client.get("/api/v1/sleep/schedule", headers=headers)
    assert default_sched.status_code == 200
    assert default_sched.json()["bedtime"] == "22:30"

    updated_sched = client.put(
        "/api/v1/sleep/schedule",
        headers=headers,
        json={
            "bedtime": "23:00",
            "wake_time": "06:30",
            "initial_temp_c": 19,
            "pre_cool_minutes": 90,
            "target_sleep_hours": 7.5,
            "recent_avg_sleep_hours": 7.0,
            "schedule_enabled": False,
        },
    )
    assert updated_sched.status_code == 200
    body = updated_sched.json()
    assert body["bedtime"] == "23:00"
    assert body["wake_time"] == "06:30"
    assert body["initial_temp_c"] == 19
    assert body["pre_cool_minutes"] == 90
    assert body["schedule_enabled"] is False

    refetched = client.get("/api/v1/sleep/schedule", headers=headers)
    assert refetched.status_code == 200
    assert refetched.json()["bedtime"] == "23:00"
    assert refetched.json()["initial_temp_c"] == 19
    assert refetched.json()["pre_cool_minutes"] == 90

    long_precool = client.post(
        "/api/v1/sleep/curve",
        json={
            "bedtime": "23:00",
            "wake_time": "06:00",
            "initial_temp_c": 19,
            "pre_cool_minutes": 900,
        },
    )
    assert long_precool.status_code == 200
    # 7h = 420m, so effective pre_cool_minutes must stay strictly < 420m.
    assert long_precool.json()["pre_cool_minutes"] == 419

