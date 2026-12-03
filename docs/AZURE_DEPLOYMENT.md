# Panduan Deployment ke Microsoft Azure (DTETI FT UGM)

Sesuai ketentuan Modul 1 (*"Produk akhir dari setiap kelompok akan di deploy pada akun Azure milik departemen untuk showcase"*), ComfyAir mendukung deployment kontainer penuh di Microsoft Azure menggunakan **Azure Container Apps** (direkomendasikan) atau **Azure App Service for Containers**.

---

## 1. Prasyarat
- Akun Azure DTETI & Azure CLI (`az`)
- Proyek **Supabase PostgreSQL** (sudah menjalankan [backend/schema.sql](../backend/schema.sql)) dengan `SUPABASE_URL` dan `SUPABASE_KEY`
  *(Tanpa database persisten eksternal, SQLite lokal di dalam kontainer akan ter-reset setiap kali kontainer restart/redeploy.)*
- Registry kontainer: **GitHub Container Registry (`ghcr.io`)** atau **Azure Container Registry (ACR)**

---

## 2. Pengujian Lokal via Docker Compose
```powershell
docker compose up --build
```
- Backend FastAPI + `XGBRegressor` (`libgomp1` terpasang pada [backend/Dockerfile](../backend/Dockerfile)) berjalan di `http://localhost:8000` dengan `HEALTHCHECK` otomatis ke `/api/v1/health`.
- Frontend statis Nginx Alpine ([frontend/Dockerfile](../frontend/Dockerfile)) berjalan di `http://localhost:3000`.

---

## 3. Opsi A — Azure Container Apps (Direkomendasikan)

**Azure Container Apps** menangani target port non-80 (`8000` dan `3000`), HTTPS otomatis, dan koneksi **WebSocket** (`/api/v1/ws/telemetry`) tanpa konfigurasi tambahan.

```bash
# 1. Login & buat Resource Group
az login
az group create --name rg-comfyair-dteti --location southeastasia

# 2. Buat Container Apps Environment
az containerapp env create \
  --name env-comfyair \
  --resource-group rg-comfyair-dteti \
  --location southeastasia

# 3. Deploy Backend FastAPI dari GHCR / ACR
az containerapp create \
  --name comfyair-api \
  --resource-group rg-comfyair-dteti \
  --environment env-comfyair \
  --image ghcr.io/beambomb/comfyair-backend:latest \
  --target-port 8000 \
  --ingress external \
  --min-replicas 1 \
  --max-replicas 1 \
  --env-vars \
    ENVIRONMENT=production \
    PORT=8000 \
    JWT_SECRET="<random-secret>" \
    CORS_ORIGINS="https://<frontend-fqdn>" \
    SUPABASE_URL="<supabase-url>" \
    SUPABASE_KEY="<supabase-service-or-anon-key>"

# 4. Build frontend dengan NEXT_PUBLIC_API_URL mengarah ke FQDN backend, push ke registry, lalu deploy
docker build --build-arg NEXT_PUBLIC_API_URL="https://<backend-fqdn>" \
  -t ghcr.io/beambomb/comfyair-frontend:latest ./frontend
docker push ghcr.io/beambomb/comfyair-frontend:latest

az containerapp create \
  --name comfyair-web \
  --resource-group rg-comfyair-dteti \
  --environment env-comfyair \
  --image ghcr.io/beambomb/comfyair-frontend:latest \
  --target-port 3000 \
  --ingress external \
  --min-replicas 1 \
  --max-replicas 1
```

---

## 4. Opsi B — Azure App Service for Containers (Linux)

Apabila menggunakan **Azure Web App**, Anda **wajib** menentukan `WEBSITES_PORT` (`8000` untuk backend, `3000` untuk frontend Nginx) dan mengaktifkan WebSocket agar `/api/v1/ws/telemetry` berjalan.

```bash
# 1. Buat Resource Group & App Service Plan Linux
az group create --name rg-comfyair-dteti --location southeastasia
az appservice plan create --name plan-comfyair --resource-group rg-comfyair-dteti --is-linux --sku B1

# 2. Deploy Backend FastAPI (Port 8000 + WebSocket Aktif)
az webapp create \
  --resource-group rg-comfyair-dteti \
  --plan plan-comfyair \
  --name comfyair-api \
  --deployment-container-image-name ghcr.io/beambomb/comfyair-backend:latest

az webapp config set --resource-group rg-comfyair-dteti --name comfyair-api --web-sockets-enabled true
az webapp config appsettings set --resource-group rg-comfyair-dteti --name comfyair-api --settings \
  WEBSITES_PORT=8000 \
  PORT=8000 \
  ENVIRONMENT=production \
  JWT_SECRET="<random-secret>" \
  CORS_ORIGINS="https://comfyair-web.azurewebsites.net" \
  SUPABASE_URL="<supabase-url>" \
  SUPABASE_KEY="<supabase-service-or-anon-key>"

# 3. Deploy Frontend Next.js (Port 3000)
az webapp create \
  --resource-group rg-comfyair-dteti \
  --plan plan-comfyair \
  --name comfyair-web \
  --deployment-container-image-name ghcr.io/beambomb/comfyair-frontend:latest

az webapp config appsettings set --resource-group rg-comfyair-dteti --name comfyair-web --settings \
  WEBSITES_PORT=3000
```

---

## 5. Otomatisasi CI/CD (`deploy-azure.yml`)

Workflow [.github/workflows/deploy-azure.yml](../.github/workflows/deploy-azure.yml) mem-build dan mendorong citra kontainer ke `ghcr.io/<owner>/comfyair-backend` dan `ghcr.io/<owner>/comfyair-frontend` menggunakan `GITHUB_TOKEN`, lalu men-deploy ke Azure Web App.

Siapkan hal berikut di GitHub sebelum menjalankan workflow manual dari tab **Actions**:
1. **Repository Secrets:**
   - `AZURE_WEBAPP_PUBLISH_PROFILE_BACKEND` — berkas Publish Profile XML milik Web App backend.
   - `AZURE_WEBAPP_PUBLISH_PROFILE_FRONTEND` — berkas Publish Profile XML milik Web App frontend.
   - *(Opsional)* `AZURE_CREDENTIALS` — JSON service principal jika ingin login Azure CLI dalam workflow.
2. **Akses Registry GHCR:** Pastikan visibilitas paket `comfyair-backend` dan `comfyair-frontend` di GitHub Packages diatur ke **Public** (atau tambahkan `DOCKER_REGISTRY_SERVER_*` di App Settings Azure jika private).
3. Pastikan `WEBSITES_PORT=8000`, `WEBSITES_PORT=3000`, `CORS_ORIGINS`, `JWT_SECRET`, `SUPABASE_URL`, `SUPABASE_KEY`, dan `--web-sockets-enabled true` sudah disetel di Azure Portal.

---

## 6. Deployment Frontend Statis ke GitHub Pages (`deploy-pages.yml`)

Selain container di Azure, cabang ini menyediakan workflow [.github/workflows/deploy-pages.yml](../.github/workflows/deploy-pages.yml) yang mem-build aplikasi web Next.js (`frontend/`) sebagai *static export* di GitHub Actions:
1. Karena `GITHUB_ACTIONS=true`, [frontend/next.config.ts](../frontend/next.config.ts) otomatis menerapkan `basePath: "/ComfyAir"` dan `assetPrefix: "/ComfyAir/"` agar bundel statis di `frontend/out/` berjalan di subpath `https://beambomb.github.io/ComfyAir/`.
2. Workflow menambahkan berkas `.nojekyll` pada `frontend/out/` dan mempublikasikannya ke environment `github-pages`.
3. Pastikan variabel `CORS_ORIGINS` pada backend Azure menyertakan `https://beambomb.github.io` apabila frontend diakses melalui GitHub Pages.
