---
layout: default
title: Overview & Dokumentasi
---

# ComfyAir — Project Overview & Documentation

**Nama Kelompok:** AB to Z  
**Mata Kuliah:** Senior Project Teknologi Informasi  
**Instansi:** Departemen Teknik Elektro dan Teknologi Informasi, Fakultas Teknik, Universitas Gadjah Mada  
**Repositori Utama:** [github.com/beambomb/ComfyAir](https://github.com/beambomb/ComfyAir)

---

## Ringkasan Proyek

**ComfyAir** adalah aplikasi web berbasis *cloud computing* dan *machine learning* yang membantu pengguna mengatur suhu *setpoint* AC ruangan secara adaptif tanpa perlu membeli perangkat keras atau sensor tambahan. Aplikasi ini menggabungkan data cuaca *real-time* dari Open-Meteo, indeks panas tubuh (*NOAA Heat Index*), dan model `XGBRegressor` yang dilatih pada 1.744 sampel *ASHRAE Global Thermal Comfort Database II*, serta terus belajar dari umpan balik rasa nyaman pengguna untuk menghemat konsumsi listrik dan menjaga kualitas istirahat.

### Daftar Dokumentasi

| Dokumen | Isi & Kegunaan |
| :--- | :--- |
| [**Arsitektur Sistem**](./ARCHITECTURE.md) | Diagram alur end-to-end, implementasi jaringan (REST, WebSocket, Open-Meteo), skema 10 tabel Supabase PostgreSQL / SQLite fallback, serta perbandingan 6 model ML. |
| [**Panduan Demo Produk**](./DEMO_GUIDE.md) | Kredensial dua akun demo (`demo@comfyair.id` & `admin@comfyair.id`), langkah menjalankan backend/frontend lokal, dan skenario demo lengkap. |
| [**Panduan Deployment AWS & IaaS**](./AWS_DEPLOYMENT.md) | Instruksi container Docker Compose, Amazon EC2 (IaaS Linux), Amazon ECR / App Runner, serta otomasi `deploy-aws.yml`. |
| [**Lean Canvas & Kompetitor**](./LEAN_CANVAS.md) | Pemetaan 9 blok Lean Canvas Modul 1 serta perbandingan ComfyAir terhadap Nest, ecobee, Sensibo, dan mode Eco konvensional. |

### Ringkasan Fitur & Teknologi Utama

* **5 Halaman Aplikasi + Login Dua Peran:** Dashboard utama (`/`), Pelacak Utang Tidur (`/jadwal`), Kalkulator Penghematan Listrik (`/penghematan`), Console Admin (`/admin` untuk pantau log lintas pengguna & hapus akun), Pengaturan Akun (`/akun`), serta `/login` dengan tombol masuk cepat **User Demo** (`demo@comfyair.id`) dan **Admin Demo** (`admin@comfyair.id`).
* **Teknologi:** Frontend **Next.js 16 + React 19 + TypeScript + Tailwind CSS v4**, Backend **FastAPI (Python 3.12) + Pydantic v2 + Uvicorn**, Basis Data **Supabase PostgreSQL (10 tabel relasional) + cadangan SQLite lokal**, serta Model AI **`XGBRegressor` (`Test R² = 0,4658`, `Test MAE = 0,8751°C`, `82,2%` akurat dalam `±1,5°C`)**.
* **Pengujian Otomatis:** `35` unit test backend (`pytest`) dan `11` unit test frontend terverifikasi lulus.

---

## Anggota Kelompok

* **Arnold Gavrael Bonardo Situmorang** — 24/539797/TK/59872 *(Ketua · Project Manager & Software Engineer)*
* **Zakhrova Salsabila** — 24/534625/TK/59268 *(UX Designer & AI Engineer)*
* **Johannes De Deo Dimas Aryobimo** — 24/540351/TK/59948 *(Cloud Engineer & Software Engineer)*

---

## Informasi Produk & Perancangan Tahap 1–3 SDLC

* **Nama Produk:** ComfyAir
* **Jenis Produk:** Web Application (Cloud & Machine Learning Based)
* **Latar Belakang & Permasalahan:** Penggunaan AC yang kurang optimal sering kali menyebabkan pemborosan energi listrik serta ketidaknyamanan temperatur akibat perubahan suhu dan kelembapan lingkungan luar yang dinamis.
* **Ide Solusi:** Solusi web cerdas berbasis *cloud computing* dan *machine learning* yang mengintegrasikan data cuaca luar guna menghitung rekomendasi suhu *setpoint* AC dinamis, mengkalibrasi prediksi berdasarkan umpan balik kenyamanan pengguna, dan menyajikan estimasi penghematan biaya listrik secara praktis tanpa memerlukan perangkat keras tambahan.
* **Analisis Kompetitor:** Berbeda dengan termostat pintar konvensional (seperti Nest atau ecobee) yang membutuhkan instalasi perangkat keras mahal, ComfyAir hadir sebagai solusi berbasis perangkat lunak murni (*software-only*) yang mengandalkan integrasi data cuaca *real-time* dan model ML untuk memberikan rekomendasi suhu efisien tanpa biaya investasi alat tambahan.

### a. Tujuan dari produk
> Menghitung rekomendasi suhu *setpoint* AC dinamis menggunakan *machine learning*, menyesuaikan prediksi melalui kalibrasi umpan balik kenyamanan pengguna, dan menyajikan estimasi penghematan biaya listrik secara praktis tanpa memerlukan perangkat keras tambahan.

### b. Pengguna potensial dan kebutuhannya
> Penggunanya adalah orang-orang yang memiliki AC dan tinggal di daerah tropis dengan perubahan suhu serta kelembapan yang dinamis.
>
> Kebutuhannya adalah menjaga kenyamanan pengguna saat menggunakan AC dengan mengoptimalkan suhu *setpoint* AC sehingga meminimalkan pemborosan listrik maupun rasa terlalu dingin.

### c. Use Case Diagram

<img width="958" height="649" alt="Use Case Diagram ComfyAir" src="https://github.com/user-attachments/assets/a29414b6-c143-43fa-a34c-657bda5573e6" />

### d. Functional requirements

| FR | Deskripsi |
| :--- | :--- |
| **FR 1** | Sistem dapat melakukan autentikasi dan manajemen akun pengguna |
| **FR 2** | Sistem dapat mengelola data profil AC dan konfigurasi tarif listrik pengguna. |
| **FR 3** | Sistem dapat menampilkan ringkasan status dan kontrol utama AC. |
| **FR 4** | Sistem dapat menampilkan *dashboard* interaktif yang memuat informasi cuaca *real-time*. |
| **FR 5** | Sistem dapat menampilkan hasil rekomendasi suhu otomatis menggunakan model Machine Learning. |
| **FR 6** | Sistem dapat merekam umpan balik kenyamanan pengguna untuk mengkalibrasi prediksi suhu Machine Learning secara adaptif. |
| **FR 7** | Sistem dapat menghitung rekomendasi suhu optimal menggunakan model Machine Learning |
| **FR 8** | Sistem dapat menyajikan filter periode waktu (harian, mingguan, bulanan) untuk menampilkan akumulasi penghematan biaya. |
| **FR 9** | Sistem dapat mengalkulasi dan menyajikan estimasi penghematan konsumsi listrik serta biaya. |

### e. Entity Relationship Diagram

<img width="1850" height="789" alt="Entity Relationship Diagram ComfyAir" src="https://github.com/user-attachments/assets/eb0e4217-51ce-468f-9570-5468367fc0cd" />

### f. Low Fidelity Wireframe

<img width="783" height="484" alt="Wireframe 1" src="https://github.com/user-attachments/assets/63ddb5b9-4a06-4a06-8b1b-c683d0814fa6" />

<img width="499" height="480" alt="Wireframe 2" src="https://github.com/user-attachments/assets/143276ec-8041-497f-9366-2c2d87e024b3" />

<img width="504" height="484" alt="Wireframe 3" src="https://github.com/user-attachments/assets/3fd5040e-3293-4cc6-ac4e-2fc4505927b7" />

### g. Gantt-Chart pengerjaan proyek dalam kurun waktu 1 semester

<img width="702" height="509" alt="Gantt Chart ComfyAir" src="https://github.com/user-attachments/assets/33fbcbbf-4298-4dc6-bdee-47355ed43f2f" />
