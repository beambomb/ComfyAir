---
layout: default
title: Arsitektur Sistem
---

# Arsitektur Sistem ComfyAir

ComfyAir dirancang menggunakan arsitektur *decoupled full-stack* yang memisahkan antarmuka web 5 halaman (Next.js) dengan layanan API cerdas (FastAPI + XGBoost) dan penyimpanan relasional *cloud* 10 tabel (Supabase PostgreSQL / cadangan SQLite).

## Diagram Arsitektur

```mermaid
flowchart LR
    User["Pengguna (Desktop / Mobile)"] -->|HTTP/HTTPS & WebSocket| FE["Frontend Next.js (Dasbor, Jadwal, Penghematan, Admin, Akun)"]
    FE -->|REST JSON + Bearer JWT| API["Backend FastAPI (/api/v1)"]
    FE -->|WS /api/v1/ws/telemetry| WS["Telemetry WebSocket Hub"]
    API -->|HTTPS + 10m TTL Cache| Meteo["Open-Meteo Weather API"]
    API -->|Feature Engineering + Calibration| ML["XGBRegressor (ASHRAE II)"]
    API -->|Cloud Primary| Supa["Supabase PostgreSQL (10 Tabel)"]
    API -->|Local Fallback| SQLite["SQLite (comfyair.db)"]
```

---

## 1. Implementasi Jaringan Komputer

| Komponen | Protokol / Mekanisme | Detail Implementasi |
| :--- | :--- | :--- |
| **REST API** | `HTTP/1.1` / `HTTPS` JSON | Endpoint versi `/api/v1/*` dengan validasi skema ketat Pydantic v2 (`backend/app/api/v1/*`) |
| **Weather Upstream** | `HTTPS` (`httpx.AsyncClient`) | Konsumsi API Open-Meteo untuk 8 kota Indonesia dengan *timeout* 3,5 detik dan *TTL cache* 10 menit |
| **Real-time Telemetry** | `WebSocket` (`WS`) | Endpoint `/api/v1/ws/telemetry` menyiarkan paket event prediksi & umpan balik secara langsung |
| **Network Observability** | HTTP Middleware & Headers | Header respons `X-Process-Time-Ms` mencatat durasi pemrosesan server; `/api/v1/health` membaca `X-Forwarded-For` untuk identifikasi IP klien |
| **Keamanan Sesi** | Bearer JWT (`HS256`) + Refresh Token | Autentikasi tanpa *state* pada header `Authorization`, dengan pencatatan `ip_address` dan `user_agent` pada tabel `sessions` |

---

## 2. Implementasi Komputasi Awan

- **Database-as-a-Service (Supabase PostgreSQL):** Menggunakan skema 10 tabel ([backend/schema.sql](https://github.com/beambomb/ComfyAir/blob/main/backend/schema.sql)): `roles`, `users`, `sessions`, `refresh_tokens`, `user_preferences`, `comfort_feedback`, `weather_data`, `temperature_recommendations`, `energy_saving_logs`, dan `sleep_schedules`.
- **Automatic Local Fallback:** Apabila variabel `SUPABASE_URL` dan `SUPABASE_KEY` belum diisi saat pengembangan lokal, [storage.py](https://github.com/beambomb/ComfyAir/blob/main/backend/app/core/storage.py) otomatis menginisialisasi skema identik pada `SQLite` lokal dengan akun demo siap pakai.
- **Containerization & Cloud Hosting:** `backend/Dockerfile` dan `frontend/Dockerfile` membungkus layanan dalam kontainer independen pada jaringan Docker `comfyair-net`, dengan templat deployment untuk **Amazon Web Services (EC2 IaaS / App Runner / ECS)** dan dokumentasi statis pada **GitHub Pages**.

---

## 3. Implementasi Kecerdasan Buatan (Machine Learning)

### Fitur & Rekayasa Fitur ([thermal.py](https://github.com/beambomb/ComfyAir/blob/main/backend/app/services/thermal.py))
Model `XGBRegressor` (`v3.2.0-tropical-no-rh-clean`) menggunakan 14 fitur numerik dan konteks iklim tropis dari *ASHRAE Global Thermal Comfort Database II*:
1. `outdoor_temp`, `temp_anomaly_c`, `cooling_degree_c`, dan `temp_squared` (fitur suhu luar & turunan non-linear).
2. `air_velocity` (`0,12 m/s`), `clo` (`0,56`), dan `met` (`1,15`) sebagai baseline termal dalam ruang tropis.
3. Tiga fitur *one-hot* iklim tropis (`climate_Tropical monsoon`, `climate_Tropical rainforest`, `climate_Tropical wet savanna`) dan empat fitur *one-hot* musim (`season_Autumn`, `season_Spring`, `season_Summer`, `season_Winter`).
4. Penyesuaian *runtime* aplikasi: *offset* mode (`ECO +1,5°C`, `SLEEP +0,5°C`, `COMFORT -0,5°C`), koreksi kelembapan (`>70%`), koreksi panas luar (`>30°C`), serta perhitungan *NOAA Rothfusz Heat Index* (`heat_index_c`).

### Kalibrasi Umpan Balik Personal (`comfort_feedback`)
Setiap kali pengguna menekan `Terlalu dingin` (`+1,0°C`), `Pas` (`0,0°C`), atau `Terlalu panas` (`-1,0°C`) di Dasbor, backend menyimpan catatan tersebut pada tabel `comfort_feedback` dan menghitung bias personal teredam yang langsung mengkalibrasi keluaran `XGBRegressor` pada prediksi berikutnya (`18–27°C`).

### Perbandingan Model (ASHRAE II · 1.744 Sampel · 80/20 Split · 5-Fold CV)

| Algoritma | CV R² (Mean ± Std) | Test R² | Test MAE (°C) | Test RMSE (°C) | Status |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`XGBRegressor`** | **0,4594 ± 0,0305** | **0,4658** | **0,8751** | **1,1121** | **Dipilih (`comfyair_model_xgb.pkl`)** |
| `GradientBoostingRegressor` | 0,4550 ± 0,0433 | 0,4592 | 0,8769 | 1,1190 | Kandidat |
| `XGBRegressor_Default` | 0,4287 ± 0,0385 | 0,4225 | 0,9042 | 1,1563 | Kandidat |
| `LinearRegression` | 0,3941 ± 0,0299 | 0,4009 | 0,9286 | 1,1778 | Baseline Linear |
| `Ridge` | 0,3936 ± 0,0290 | 0,3968 | 0,9334 | 1,1819 | Baseline Linear |
| `RandomForestRegressor` | 0,4423 ± 0,0355 | 0,3904 | 0,9314 | 1,1881 | Kandidat |

*(Akurasi model aktif `XGBRegressor` pada data uji: **63,0%** prediksi berada dalam `±1,0°C`, **82,2%** dalam `±1,5°C`, dan **100%** konsisten terhadap arah pendinginan.)*
