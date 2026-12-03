# ComfyAir

**Proyek Senior Project TI · Kelompok AB to Z · DTETI FT UGM**

Solusi web berbasis **Jaringan Komputer**, **Komputasi Awan**, dan **Kecerdasan Buatan** untuk merekomendasikan suhu *setpoint* AC secara dinamis berdasarkan cuaca luar *real-time*, mengkalibrasi preferensi kenyamanan pengguna melalui *feedback loop* ML, dan menghitung estimasi penghematan listrik tanpa perangkat keras tambahan.

---

## Anggota Kelompok & Pembagian Peran

| Nama | NIM | Peran | Tanggung Jawab Utama |
| :--- | :--- | :--- | :--- |
| **Arnold Gavrael Bonardo Situmorang** *(Ketua)* | `24/539797/TK/59872` | Project Manager (PM) & Software Engineer (SE) | Perencanaan proyek, arsitektur sistem, integrasi backend/frontend |
| **Zakhrova Salsabila** | `24/534625/TK/59268` | UI/UX Designer (UXD) & AI Engineer (AIE) | Antarmuka web 5 halaman, dataset termal, pelatihan & kalibrasi model ML |
| **Johannes De Deo Dimas Aryobimo** | `24/540351/TK/59948` | Cloud Engineer (CE) & Software Engineer (SE) | Skema basis data relasional, Docker, CI/CD, deployment Azure & GitHub Pages |

---

## Latar Belakang & Rumusan Masalah

Di wilayah tropis Indonesia, pengguna AC rumah tangga umumnya menyetel suhu konstan terlalu rendah (`18°C–20°C`). Akibatnya:
1. **Pemborosan energi listrik:** Setiap penurunan *setpoint* `1°C` di bawah kondisi nyaman meningkatkan beban kerja kompresor sekitar `6%–8%`, berdampak langsung pada tagihan listrik rumah tangga PLN golongan R-1 (`Rp1.444,70/kWh`).
2. **Ketidaknyamanan termal:** Pengaturan suhu AC manual tidak memperhitungkan kombinasi suhu luar, kelembapan tinggi (*heat index*), jam lokal, dan preferensi individu pengguna.
3. **Biaya perangkat keras *smart thermostat*:** Produk seperti Nest, ecobee, atau pengontrol IR pintar memerlukan perangkat tambahan berbiaya tinggi dan instalasi fisik.

**Solusi ComfyAir:** Aplikasi web SaaS 5 halaman (**Dasbor**, **Jadwal Tidur**, **Penghematan**, **Admin**, **Akun**) serta halaman `/login` dua peran (`demo@comfyair.id` & `admin@comfyair.id`) tanpa sensor tambahan yang menggabungkan data cuaca multi-kota via Open-Meteo API, model *machine learning* `XGBRegressor` berbasis *Heat Index* (NOAA) dan ASHRAE Global Thermal Comfort Database II, kalibrasi preferensi adaptif (`Too cold` / `Just right` / `Too warm`), pelacak utang tidur (`/jadwal`), pencatatan penghematan berbasis *cloud*, dan console admin (`/admin`).

---

## Tiga Pilar Teknologi

1. **Jaringan Komputer**
   - Komunikasi client-server berbasis **HTTP/REST** (FastAPI + JSON) dan **HTTPS** ke Open-Meteo Weather API dengan *in-memory TTL caching* (10 menit) serta pengukuran latensi *upstream*.
   - Kanal **WebSocket** (`WS /api/v1/ws/telemetry`) untuk sinkronisasi telemetri prediksi dan umpan balik secara *real-time*.
   - Middleware observabilitas `X-Process-Time-Ms`, inspeksi header `X-Forwarded-For` untuk identifikasi IP klien, serta konfigurasi CORS terukur.
2. **Komputasi Awan**
   - Penyimpanan data terpusat pada **Supabase PostgreSQL** (10 tabel relasional pada [schema.sql](backend/schema.sql), termasuk `sleep_schedules`) dengan *fallback* **SQLite lokal** otomatis saat mode luring.
   - Kontainerisasi penuh (`backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`) siap *deploy* pada **Microsoft Azure Web App / Container Apps** milik DTETI FT UGM (`deploy-azure.yml`), serta **GitHub Pages** (`deploy-pages.yml`) untuk *hosting* statis aplikasi frontend Next.js (`frontend/out` di `/ComfyAir`).
3. **Kecerdasan Buatan**
   - Pipeline pelatihan [train_xgboost.ipynb](backend/ml/train_xgboost.ipynb) dengan dataset ASHRAE Global Thermal Comfort Database II (`ashrae_db2.01.csv.zip`), *feature engineering* termal ([thermal.py](backend/app/services/thermal.py)), dan *cross-validation*.
   - Model aktif: **`XGBRegressor`** (`CV R² = 0,4594`, `Test R² = 0,4658`, `MAE = 0,8751°C`) yang disimpan pada `comfyair_model_xgb.pkl` dan dipadukan dengan penyesuaian termal aplikasi & kalibrasi pengguna.
   - **Kalibrasi Adaptif Personal:** Umpan balik kenyamanan pengguna disimpan ke tabel `comfort_feedback` dan secara langsung mengkalibrasi prediksi model ML berikutnya.

---

## Matriks Keterlacakan Kebutuhan Fungsional (`FR 1`–`FR 9`)

| Kode | Kebutuhan Fungsional | Endpoint Backend | Halaman Frontend |
| :--- | :--- | :--- | :--- |
| **FR 1** | Autentikasi & manajemen akun pengguna | `POST /api/v1/auth/register`, `login`, `refresh`, `logout`, `GET /me` | `/login`, `/akun` |
| **FR 2** | Pengelolaan profil AC (PK), tarif listrik, & kota | `GET / PUT /api/v1/preferences` | `/penghematan`, `/akun` |
| **FR 3** | Ringkasan status & kontrol utama AC | `POST /api/v1/predict` | `/` (Dasbor) |
| **FR 4** | Dasbor interaktif cuaca *real-time* multi-kota | `GET /api/v1/weather`, `GET /api/v1/weather/cities` | `/` (Dasbor) |
| **FR 5** | Tampilan hasil rekomendasi suhu otomatis ML | `POST /api/v1/predict`, `GET /api/v1/model/info` | `/` (Dasbor), `/akun` |
| **FR 6** | Kalibrasi ML adaptif via umpan balik kenyamanan | `POST / GET / DELETE /api/v1/feedback` | `/` (Dasbor), `/akun` |
| **FR 7** | Kalkulasi rekomendasi suhu optimal ML | `ml_service.predict_setpoint()` (`XGBRegressor`) | `/` (Dasbor) |
| **FR 8** | Filter periode waktu (Harian, Mingguan, Bulanan) | `GET /api/v1/savings/logs?period=daily\|weekly\|monthly` | `/penghematan` |
| **FR 9** | Kalkulasi & pencatatan penghematan kWh dan Rupiah | `POST / DELETE /api/v1/savings/logs` | `/penghematan` |

**Fitur Tambahan & Kredensial Demo:**
- **Pelacak Utang Tidur (`/jadwal`) & Console Admin (`/admin`):** Manajemen jadwal dan target tidur (`GET / PUT /api/v1/sleep/schedule`) serta pemantauan log dan manajemen pengguna oleh admin (`GET /api/v1/admin/users`, `GET /api/v1/admin/savings/logs`, `DELETE /api/v1/admin/users/{user_id}`).
- **Akun Demo Siap Pakai:** User Demo (`demo@comfyair.id` / `comfyair123`) dan Admin Demo (`admin@comfyair.id` / `admin123`).

---

## Menjalankan Proyek Secara Lokal
Proyek dapat dijalankan dengan dua cara, yaitu secara terpisah atau menggunakan Docker Compose.

### 1. Backend (FastAPI + XGBoost)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest tests -v
.\.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000
```
Dokumentasi Swagger interaktif tersedia di `http://localhost:8000/docs`.

### 2. Frontend (Next.js)
```powershell
cd frontend
npm ci
npm test
npm run dev
```
Aplikasi web berjalan di `http://localhost:3000`.

### 3. Docker Compose (Full-Stack)
```powershell
docker compose up --build
```

---

## Dokumen Pendukung
- [Lean Canvas & Analisis Kompetitor](docs/LEAN_CANVAS.md)
- [Arsitektur Sistem, Jaringan, Cloud, & ML](docs/ARCHITECTURE.md)
- [Panduan Demo & Pengujian](docs/DEMO_GUIDE.md)
- [Panduan Deployment Azure](docs/AZURE_DEPLOYMENT.md)
- [Dokumentasi Perancangan SDLC](docs/index.md)
