# ComfyAir

**Nama Kelompok:** AB to Z

**Project:** Project Senior Project TI

**Instansi:** Departemen Teknik Elektro dan Teknologi Informasi, Fakultas Teknik, Universitas Gadjah Mada

## Anggota Kelompok

* Arnold Gavrael Bonardo Situmorang - 24/539797/TK/59872
* Zakhrova Salsabila - 24/534625/TK/59268
* Johannes De Deo Dimas Aryobimo - 24/540351/TK/59948

## Daftar Dokumentasi

* [Arsitektur Sistem, Jaringan, Cloud, & ML](./ARCHITECTURE.md) — Arsitektur *decoupled* 5 halaman frontend, 10 tabel Supabase PostgreSQL / SQLite fallback, Azure Container Apps / Web App, & GitHub Pages (`frontend/out`).
* [Panduan Demo Produk](./DEMO_GUIDE.md) — Kredensial dua akun demo (`demo@comfyair.id` & `admin@comfyair.id`) serta skenario pengujian seluruh 5 halaman (`/`, `/jadwal`, `/penghematan`, `/akun`, `/admin`).
* [Panduan Deployment Azure & GitHub Pages](./AZURE_DEPLOYMENT.md) — Deployment kontainer ke Microsoft Azure DTETI FT UGM (`deploy-azure.yml`) dan hosting statis Next.js di GitHub Pages (`deploy-pages.yml`).
* [Lean Canvas & Analisis Kompetitor](./LEAN_CANVAS.md) — Pemetaan 9 blok Lean Canvas dan perbandingan produk.

## Informasi Produk

* **Nama Produk:** ComfyAir
* **Jenis Produk:** Web Application (Cloud & Machine Learning Based)
* **Latar Belakang & Permasalahan:** Penggunaan AC yang kurang optimal sering kali menyebabkan pemborosan energi listrik serta ketidaknyamanan temperatur akibat perubahan suhu dan kelembapan lingkungan luar yang dinamis.
* **Ide Solusi:** Solusi web cerdas berbasis cloud computing dan machine learning yang mengintegrasikan data cuaca luar guna menghitung rekomendasi suhu setpoint AC dinamis, mengkalibrasi prediksi berdasarkan umpan balik kenyamanan pengguna, dan menyajikan estimasi penghematan biaya listrik, praktis, dan tanpa memerlukan perangkat keras tambahan.
* **Analisis Kompetitor:** Berbeda dengan termostat pintar konvensional (seperti Nest atau ecobee) yang membutuhkan instalasi perangkat keras mahal, ComfyAir hadir sebagai solusi berbasis perangkat lunak murni (SaaS) yang mengandalkan integrasi data cuaca real-time dan model ML untuk memberikan rekomendasi suhu efisien tanpa biaya investasi alat tambahan.

### Perancangan Tahap 1-3 SDLC

a. **Tujuan dari produk**
   > Menghitung rekomendasi suhu setpoint AC dinamis menggunakan machine learning, menyesuaikan prediksi melalui kalibrasi umpan balik kenyamanan pengguna, dan menyajikan estimasi penghematan biaya listrik secara praktis tanpa memerlukan perangkat keras tambahan.

b. **Pengguna potensial dari produk dan kebutuhan para pengguna tersebut**
   > Penggunanya adalah orang-orang yang memiliki AC dan tinggal di daerah tropis dengan perubahan suhu serta kelembapan yang dinamis.
   > 
   > Kebutuhannya adalah menjaga kenyamanan pengguna saat menggunakan AC dengan mengoptimalkan suhu setpoint AC sehingga meminimalisir pemborosan listrik maupun rasa terlalu dingin.
   
c. **Use Case Diagram**

<img width="958" height="649" alt="image" src="https://github.com/user-attachments/assets/a29414b6-c143-43fa-a34c-657bda5573e6" />

d. **Functional requirements untuk use case yang telah dirancang**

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

e. **Entity Relationship Diagram**

<img width="1850" height="789" alt="image" src="https://github.com/user-attachments/assets/eb0e4217-51ce-468f-9570-5468367fc0cd" />

f. **Low Fidelity Wireframe**

<img width="783" height="484" alt="image" src="https://github.com/user-attachments/assets/63ddb5b9-36a8-4a06-8b1b-c683d0814fa6" />

<img width="499" height="480" alt="image" src="https://github.com/user-attachments/assets/143276ec-8041-497f-9366-2c2d87e024b3" />

<img width="504" height="484" alt="image" src="https://github.com/user-attachments/assets/3fd5040e-3293-4cc6-ac4e-2fc4505927b7" />

g. **Gantt-Chart pengerjaan proyek dalam kurun waktu 1 semester**

<img width="702" height="509" alt="image" src="https://github.com/user-attachments/assets/33fbcbbf-4298-4dc6-bdee-47355ed43f2f" />






