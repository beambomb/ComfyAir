---
layout: default
title: Panduan Demo Produk
---

# Panduan Demo Produk — ComfyAir

Panduan langkah demi langkah untuk menjalankan dan mendemonstrasikan seluruh fitur ComfyAir saat presentasi akhir Senior Project TI.

## Kredensial Akun Demo
- **Pengguna Demo (`user`):** `demo@comfyair.id` / `comfyair123`
- **Admin Demo (`admin`):** `admin@comfyair.id` / `admin123`

*(Kedua akun otomatis tersedia pada basis data lokal; pengguna dapat memilih salah satu di halaman `/login` atau mendaftarkan akun baru.)*

---

## Persiapan Sebelum Demo

1. Jalankan backend FastAPI di terminal pertama:
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000
   ```
2. Jalankan frontend Next.js di terminal kedua:
   ```powershell
   cd frontend
   npm run dev
   ```
3. Pastikan kedua URL berikut merespons:
   - Aplikasi Web: `http://localhost:3000/`
   - Swagger API Docs: `http://localhost:8000/docs`

---

## Alur Demo Langsung

### 1. Halaman Masuk (`/login`) & Dasbor (`/`) — Autentikasi, Pilar AI, Kalibrasi, & Jaringan
1. Buka `http://localhost:3000/` saat belum masuk (otomatis diarahkan ke `/login`), lalu pilih tombol **Pengguna Demo** (`demo@comfyair.id`) atau **Admin Demo** (`admin@comfyair.id`) untuk masuk ke `/`.
2. Tunjukkan angka **Setpoint** hasil prediksi model ML (`XGBRegressor`) beserta baris info `Heat index ...°C`.
3. Ganti kota pada pemilih **Weather** (misal `Yogyakarta` -> `Jakarta`) dan perhatikan data suhu/kelembapan diambil dari endpoint server `/api/v1/weather` dan langsung memperbarui prediksi ML.
4. Ubah mode (`Eco`, `Sleep`, `Comfort`) atau gunakan tombol **Simulate** untuk memperlihatkan perubahan *setpoint* secara adaptif.
5. Klik tombol umpan balik **Too cold** / **Just right** / **Too warm** untuk menunjukkan bagaimana ComfyAir menyimpan preferensi pengguna ke database dan menyesuaikan prediksi ML berikutnya.

### 2. Halaman Jadwal Tidur (`/jadwal`) — Pelacak Utang Tidur (*Sleep Debt*)
1. Buka tab **Sleep** (`/jadwal`) untuk mengatur jam tidur (`Bedtime`) dan jam bangun (`Wake time`), misalnya `22:30`–`06:00`, serta target tidur ideal per malam (`8.0 hrs / night`).
2. Perhatikan sistem langsung menghitung skor kesiapan tidur (`Score 91/100`), durasi malam ini (`7.5 hrs`), dan proyeksi utang tidur 7 hari (`3.5 hrs`), lengkap dengan saran penyesuaian jam tidur (`Move bedtime to 22:00`) serta tombol **Save Schedule**.

### 3. Halaman Penghematan (`/penghematan`) — Filter Periode & Pencatatan Cloud (FR 8 & FR 9)
1. Uji filter periode **Daily**, **Weekly**, dan **Monthly** untuk melihat perubahan biaya baseline `20°C` vs biaya *setpoint* optimal.
2. Ubah **AC Capacity** (`1.5 PK`), **Tariff (Rp/kWh)**, dan **Hours / night**, lalu perhatikan perhitungan kWh dasar dan penghematan Rupiah berubah secara langsung.
3. Tekan tombol **Log savings** untuk menyimpan log ke tabel `energy_saving_logs`.

### 4. Halaman Akun (`/akun`) — Pilar Cloud & Autentikasi (FR 1 & FR 2)
1. Tunjukkan profil akun aktif beserta pengaturan kota, kapasitas PK AC, tarif listrik, dan tombol keluar di bagian atas.
2. Tunjukkan informasi status koneksi API dan penyimpanan basis data (`Supabase PostgreSQL` / `SQLite Lokal`).

### 5. Panel Admin (`/admin`) — Monitoring Log & Manajemen Pengguna (Role `admin`)
1. Masuk menggunakan tombol **Admin Demo** (`admin@comfyair.id`) pada `/login` sehingga tab **Admin** muncul pada navigasi.
2. Buka `/admin` untuk melihat ringkasan pengguna terdaftar, total penghematan seluruh akun, daftar seluruh akun (`Users`), memfilter **User Savings Logs** milik pengguna lain (`All other users` atau per akun tertentu), serta menghapus akun pengguna lain melalui konfirmasi tombol `Delete`.
