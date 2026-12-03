---
layout: default
title: Panduan Deployment AWS & IaaS
---

# Panduan Deployment ke Amazon Web Services (AWS) & Layanan IaaS

ComfyAir dirancang agar mudah dijalankan secara *remote* pada infrastruktur awan **Amazon Web Services (AWS)** menggunakan **Amazon EC2** (layanan IaaS berbasis Linux dengan Docker Compose — direkomendasikan) atau **AWS App Runner / Amazon ECS** untuk menjalankan kontainer secara terkelola.

---

## 1. Prasyarat
- Akun AWS (EC2 atau App Runner/ECS) serta AWS CLI (`aws`) bila memakai registry Amazon ECR
- Proyek **Supabase PostgreSQL** (sudah menjalankan [backend/schema.sql](https://github.com/beambomb/ComfyAir/blob/main/backend/schema.sql)) dengan nilai `SUPABASE_URL` dan `SUPABASE_KEY`
  *(Tanpa basis data eksternal yang persisten, SQLite lokal di dalam kontainer akan ter-reset apabila kontainer dibuat ulang.)*
- Registry kontainer: **GitHub Container Registry (`ghcr.io`)** atau **Amazon Elastic Container Registry (`ECR`)**

---

## 2. Pengujian Lokal via Docker Compose
```powershell
docker compose up --build
```
- Backend FastAPI + `XGBRegressor` (`libgomp1` sudah terpasang pada [backend/Dockerfile](https://github.com/beambomb/ComfyAir/blob/main/backend/Dockerfile)) berjalan pada port `8000` dengan `HEALTHCHECK` otomatis ke `/api/v1/health`.
- Frontend statis Nginx Alpine ([frontend/Dockerfile](https://github.com/beambomb/ComfyAir/blob/main/frontend/Dockerfile)) melayani halaman aplikasi web di port `3000` (dapat dipetakan ke port `80` via `FRONTEND_PORT=80`).

---

## 3. Opsi A — Amazon EC2 (IaaS Linux + Docker Compose, Direkomendasikan)

**Amazon EC2** memberi kontrol penuh atas port (`80`/`3000` dan `8000`), koneksi **WebSocket** (`/api/v1/ws/telemetry`), serta biaya hemat (kompatibel dengan *AWS Free Tier*).

1. **Buat Instance EC2 di Region terdekat (`ap-southeast-1` / Singapore):**
   - AMI: **Ubuntu Server 24.04 LTS**
   - Instance type: `t3.small` (atau `t2.micro` Free Tier untuk uji coba ringan)
   - **Security Group Inbound Rules:**
     - `SSH (TCP 22)` → IP Anda
     - `HTTP (TCP 80)` dan `Custom TCP (3000)` → `0.0.0.0/0` (Frontend Web)
     - `Custom TCP (8000)` → `0.0.0.0/0` (Backend API & WebSocket)

2. **Pasang Docker dan jalankan aplikasi di EC2:**
   ```bash
   # Di dalam server EC2 Ubuntu
   sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 git
   sudo usermod -aG docker ubuntu
   # Login ulang agar grup docker aktif

   git clone -b final-aws https://github.com/beambomb/ComfyAir.git
   cd ComfyAir
   ```

3. **Siapkan berkas `.env` di root proyek lalu jalankan:**
   ```bash
   cat << 'EOF' > .env
   FRONTEND_PORT=80
   NEXT_PUBLIC_API_URL=http://<EC2_PUBLIC_IP>:8000
   CORS_ORIGINS=http://<EC2_PUBLIC_IP>,http://<EC2_PUBLIC_IP>:3000
   JWT_SECRET=<random-secret-minimal-32-karakter>
   SUPABASE_URL=<supabase-project-url>
   SUPABASE_KEY=<supabase-service-or-anon-key>
   EOF

   docker compose up -d --build
   ```

4. **Verifikasi Akses Remote:**
   - Aplikasi Web: `http://<EC2_PUBLIC_IP>/`
   - Healthcheck API: `http://<EC2_PUBLIC_IP>:8000/api/v1/health`
   - Dokumentasi Swagger OpenAPI: `http://<EC2_PUBLIC_IP>:8000/docs`

---

## 4. Opsi B — Amazon ECR + AWS App Runner / Amazon ECS

Jika ingin memakai layanan kontainer terkelola tanpa mengelola server OS:

```bash
# 1. Login ke Amazon ECR (ganti <ACCOUNT_ID> sesuai ID akun AWS Anda)
aws ecr get-login-password --region ap-southeast-1 | \
  docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.ap-southeast-1.amazonaws.com

# 2. Buat repository ECR untuk backend dan frontend
aws ecr create-repository --repository-name comfyair-backend --region ap-southeast-1
aws ecr create-repository --repository-name comfyair-frontend --region ap-southeast-1

# 3. Build dan push image backend (port 8000)
docker build -t comfyair-backend ./backend
docker tag comfyair-backend:latest <ACCOUNT_ID>.dkr.ecr.ap-southeast-1.amazonaws.com/comfyair-backend:latest
docker push <ACCOUNT_ID>.dkr.ecr.ap-southeast-1.amazonaws.com/comfyair-backend:latest

# 4. Setelah layanan backend mendapat URL publik (misal https://<service>.ap-southeast-1.awsapprunner.com),
#    build dan push image frontend dengan URL backend tersebut
docker build --build-arg NEXT_PUBLIC_API_URL="https://<backend-apprunner-url>" -t comfyair-frontend ./frontend
docker tag comfyair-frontend:latest <ACCOUNT_ID>.dkr.ecr.ap-southeast-1.amazonaws.com/comfyair-frontend:latest
docker push <ACCOUNT_ID>.dkr.ecr.ap-southeast-1.amazonaws.com/comfyair-frontend:latest
```

---

## 5. Otomatisasi CI/CD (`deploy-aws.yml`)

Workflow [.github/workflows/deploy-aws.yml](https://github.com/beambomb/ComfyAir/blob/final-aws/.github/workflows/deploy-aws.yml) otomatis mem-build dan mendorong citra kontainer ke `ghcr.io/<owner>/comfyair-backend` dan `ghcr.io/<owner>/comfyair-frontend` menggunakan `GITHUB_TOKEN`, serta mendukung sinkronisasi opsional ke Amazon ECR dan deployment SSH ke EC2.

Siapkan GitHub **Repository Secrets** berikut apabila ingin mengaktifkan deploy otomatis dari tab **Actions**:
1. **Deployment ke Amazon EC2 (Opsional):**
   - `AWS_EC2_HOST` — Public IP atau DNS instance EC2 Anda.
   - `AWS_EC2_USER` — Username SSH (default `ubuntu`).
   - `AWS_EC2_SSH_KEY` — Isi private key `.pem` untuk akses SSH ke EC2.
2. **Mirror ke Amazon ECR (Opsional):**
   - `AWS_ACCESS_KEY_ID` dan `AWS_SECRET_ACCESS_KEY` — Kredensial IAM dengan izin `AmazonEC2ContainerRegistryFullAccess`.
