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

## Alur Demo Langsung (4 Menit)

### 1. Halaman Masuk (`/login`) & Dasbor (`/`) — Autentikasi, Pilar AI, Kalibrasi, & Jaringan
1. Buka `http://localhost:3000/` saat belum masuk (otomatis diarahkan ke `/login`), lalu pilih tombol **Pengguna Demo** (`demo@comfyair.id`) atau **Admin Demo** (`admin@comfyair.id`) untuk masuk ke `/`.
2. Tunjukkan angka **Setpoint** hasil prediksi model ML (`XGBRegressor`) beserta baris info `Indeks panas ...°C`.
3. Ganti kota pada pemilih **Cuaca** (misal `Yogyakarta` -> `Jakarta`) dan perhatikan data suhu/kelembapan diambil dari endpoint server `/api/v1/weather` dan langsung memperbarui prediksi ML.
4. Ubah mode (`Hemat`, `Tidur`, `Nyaman`) atau geser tombol `−` / `+` pada suhu & kelembapan untuk memperlihatkan perubahan *setpoint* secara adaptif, lalu tekan `Reset` untuk kembali ke cuaca *live*.
5. Klik tombol umpan balik **Terlalu dingin** / **Pas** / **Terlalu panas** untuk menunjukkan bagaimana ComfyAir menyimpan preferensi pengguna dan menampilkan penyesuaian `kalibrasi +...°C` langsung pada rekomendasi ML, lalu tekan **Reset kalibrasi** bila ingin mengembalikan ke setelan dasar.

### 2. Halaman Penghematan (`/penghematan`) — Filter Periode & Pencatatan Cloud (FR 8 & FR 9)
1. Uji filter periode **Harian**, **Mingguan**, dan **Bulanan** untuk melihat perubahan biaya baseline `20°C` vs biaya *setpoint* optimal.
2. Ubah **Daya AC** (`1,5 PK`), **Tarif listrik**, dan **Jam / malam**, lalu perhatikan perhitungan kWh dasar dan penghematan Rupiah berubah real-time.

### 3. Halaman Akun & Diagnostik Sistem (`/akun`) — Pilar Cloud & Autentikasi (FR 1 & FR 2)
1. Tunjukkan profil akun aktif `demo@comfyair.id` beserta tombol keluar di bagian atas.
2. Tunjukkan panel **Informasi Sistem** yang membaca langsung dari `/api/v1/health`, `/api/v1/model/info`, `/api/v1/feedback`, dan `WS /api/v1/ws/telemetry`:
   - Status API & WebSocket **Aktif**
   - IP Klien & *Backend* penyimpanan (`Supabase PostgreSQL` / `SQLite Lokal`)
   - Kalibrasi ML personal & status model ML aktif (`XGBRegressor`, CV R² `0,4594`, MAE `0,8751°C`)
3. Kembali ke `/penghematan` dan tekan **Catat penghematan** untuk menyimpan log ke tabel `energy_saving_logs`, lalu buktikan data muncul pada **Riwayat Penghematan** dan bertahan setelah *refresh* browser.

### 4. Panel Admin (`/admin`) — Monitoring Log & Manajemen Pengguna (Role `admin`)
1. Masuk menggunakan tombol **Admin Demo** (`admin@comfyair.id`) pada `/login` sehingga tab **Admin** muncul pada navigasi.
2. Buka `/admin` untuk melihat daftar seluruh akun terdaftar (`Daftar Pengguna`), memfilter **Log Penghematan Pengguna** milik pengguna lain (`Semua pengguna lain` atau per akun tertentu), serta menghapus akun pengguna lain melalui konfirmasi *inline* `Yakin` / `Batal`.
