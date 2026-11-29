
**RespiraCare** *(layanan backend: RespiraWatch)* adalah **Platform WebGIS Pemantauan Kualitas Udara & Peringatan Dini Penyakit Lingkungan** yang berfokus pada **ISPA (Infeksi Saluran Pernapasan Akut)** dan **Diare**. Platform ini menggabungkan pelaporan gejala warga secara *bottom-up* dengan data telemetri lingkungan dan satelit secara *top-down*, deteksi klaster spasial-temporal, serta triase berbasis Generative AI untuk membantu masyarakat tetap waspada dan memudahkan petugas Puskesmas bertindak sebelum terjadi lonjakan kasus.

---

## Daftar Isi

- [Ringkasan & Fitur Utama](#ringkasan--fitur-utama)
- [Arsitektur Sistem](#arsitektur-sistem)
- [Tech Stack](#tech-stack)
- [Struktur Repositori](#struktur-repositori)
- [Halaman & Rute Frontend](#halaman--rute-frontend)
- [API Backend & Real-Time Engine](#api-backend--real-time-engine)
- [Cara Menjalankan](#cara-menjalankan)
  - [Prasyarat](#prasyarat)
  - [1. Menjalankan Frontend](#1-menjalankan-frontend)
  - [2. Menjalankan Backend](#2-menjalankan-backend)
  - [Konfigurasi Environment (`.env`)](#konfigurasi-environment-env)
  - [Seeding Database & Akun Demo](#seeding-database--akun-demo)
- [Dokumentasi Tambahan](#dokumentasi-tambahan)
- [Lisensi](#lisensi)

---

## Ringkasan & Fitur Utama

RespiraCare menyatukan dua aliran data waktu nyata dalam satu platform kecerdasan geospasial:

1. **Pelaporan Warga (*Bottom-Up*):** Warga melaporkan gejala (`ISPA` atau `Diare`) melalui tombol gejala maupun cerita bebas / input suara, lengkap dengan kelompok usia, jumlah penderita, tingkat keparahan, dan lokasi.
2. **Telemetri Lingkungan & Satelit (*Top-Down*):** Data kualitas udara (`PM2.5`, `PM10`, `CO`, `NO2`, `SO2`, `O3`, US AQI) dan cuaca dari **Open-Meteo**, ditambah deteksi titik panas kebakaran (*hotspots*) dari **NASA FIRMS**, yang dipetakan ke sel grid geospasial.

### Fitur Unggulan

- **Peta Publik Ramah Privasi (*Privacy-by-Design*):** Peta sebaran gejala dan *heatmap* publik menerapkan **pengacakan koordinat (*coordinate jittering*) 100–200 meter** di memori sehingga lokasi rumah warga tetap terlindungi.
- **Kartu AQI & Skala 5 Tingkat:** Menampilkan Indeks Kualitas Udara (AQI) per kelurahan lengkap dengan status warna dan anjuran kesehatan (`Baik`, `Sedang`, `Tidak Sehat`, `Sangat Buruk`, `Berbahaya`).
- **Deteksi Klaster Spasial-Temporal (DBSCAN):** *Cron job* setiap 10 menit menjalankan `@turf/clusters-dbscan` (radius 500 m, minimal 5 laporan dalam 72 jam terakhir) dan poligon batas `@turf/convex` untuk mengklasifikasikan klaster ke level **Waspada**, **Siaga**, dan **Prioritas**.
- **Skor Risiko Wilayah Komposit (`O(1)` Redis):** Menghitung skor risiko per sel grid (`0.5 * Laporan + 0.3 * AQI + 0.2 * Cuaca`) dan menyimpannya di Redis Hash (`HGET`) untuk pembacaan instan.
- **Triase & Ringkasan Klaster Berbasis Generative AI:** Memanfaatkan **Google Gemini API** dengan skema JSON ketat, proteksi *prompt-injection*, serta *fallback* deterministik untuk mengekstrak gejala dari keluhan bebas warga dan menyusun ringkasan eksekutif klaster.
- **Dasbor Petugas Real-Time (Socket.io + RBAC):** Petugas Puskesmas terautentikasi (`admin`, `field_officer`, `health_analyst`) menerima pembaruan langsung `report:new`, `cluster:detected`, dan `cluster:updated`, memantau tren 7 hari kasus vs AQI, memperbarui tahap penanganan, serta mengunduh laporan CSV secara *streaming*.
- **Direktori Puskesmas Terdekat:** Daftar Puskesmas sekitar lengkap dengan jarak, jam operasional, dan tautan arah Google Maps.

---

## Arsitektur Sistem

```mermaid
flowchart LR
    Warga["Aplikasi Warga\n(Next.js 16)"] -->|REST /api/reports, /api/map, /api/aqi, /api/ai/classify| API["Express 5 REST API\n+ JWT RBAC + Redis Rate Limit"]
    Petugas["Dasbor Petugas Puskesmas\n(Next.js 16)"] -->|REST + Socket.io JWT| API

    API --> Services["Layanan Domain\n(DBSCAN, Skor Risiko, AI Triage, CSV Stream)"]
    Services --> Mongo[("MongoDB\n2dsphere GeoJSON")]
    Services --> Redis[("Redis\nCache, Hash Risiko O(1), Rate Limit")]
    Services --> Cron["node-cron\nSinkron AQI Per Jam & DBSCAN 10 Menit"]

    Services --> OpenMeteo["Open-Meteo API\nAQI & Cuaca"]
    Services --> FIRMS["NASA FIRMS API\nTitik Panas VIIRS"]
    Services --> Gemini["Google Gemini API\nKlasifikasi & Ringkasan Klaster"]
```

---

## Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | Next.js `16.4` (App Router, Turbopack), React `19`, TypeScript, Tailwind CSS `4`, Lucide React, Nunito Variable (`@fontsource-variable/nunito`) |
| **Backend** | Node.js (ESM), TypeScript, Express `5`, Socket.io `4`, `node-cron` |
| **Database & Cache** | MongoDB + Mongoose `9` (indeks geospasial `2dsphere`), Redis (`ioredis`) |
| **Komputasi Spasial** | Turf.js (`@turf/clusters-dbscan`, `@turf/convex`, `@turf/helpers`) |
| **Keamanan & Autentikasi** | `jose` (JWT HS256), `bcryptjs`, `express-rate-limit` + `rate-limit-redis` |
| **API Eksternal** | Google Gemini API, Open-Meteo API, NASA FIRMS API |

---

## Struktur Repositori

```text
respiracare/
├── frontend/                         # Aplikasi web Next.js 16 (warga & petugas)
│   ├── public/                       # Logo dan aset statis
│   └── src/
│       ├── app/                      # Halaman App Router (/peta, /lapor, /klinik, /petugas)
│       ├── components/               # AQI hero, peta ilustrasi, grafik tren, bottom sheet, UI
│       └── lib/                      # Utilitas AQI, klasifikasi gejala, sesi & state
├── backend/                          # API WebGIS Express 5 + MongoDB + Redis + Socket.io
│   ├── .env.example                  # Contoh konfigurasi environment backend
│   ├── PRD.md                        # Dokumen kebutuhan produk (PRD)
│   ├── README.md                     # Spesifikasi teknis lengkap backend
│   └── src/
│       ├── config/                   # Konfigurasi MongoDB, Redis, dan Socket.io
│       ├── controllers/              # Handler HTTP & streaming ekspor CSV
│       ├── jobs/                     # Cron job latar belakang (aqiCron, clusterCron)
│       ├── middlewares/              # Autentikasi JWT RBAC & rate limiter Redis per perangkat
│       ├── models/                   # Skema Mongoose GeoJSON (Report, Cluster, GridCell, dll.)
│       ├── routes/                   # Definisi rute REST API
│       ├── seeders/                  # masterSeeder (seed penuh + diagnostik) & officerSeeder
│       ├── services/                 # DBSCAN, Open-Meteo, NASA FIRMS, Gemini AI, skor risiko
│       └── utils/                    # AppError, helper cache, JWT, password, format respons
├── respirawatch-api-documentation/   # Koleksi API Bruno & dokumentasi Alur 1–6
└── LICENSE                           # GNU General Public License v3.0
```

> **Catatan Branch:** Pengembangan aktif terbagi pada branch `main`, `frontend` (antarmuka warga & petugas terbaru), `feat/backend`, dan `feat/backend-3-4` (rute API, seeder, serta koleksi dokumentasi Bruno).

---

## Halaman & Rute Frontend

| Rute | Layar | Deskripsi |
| :--- | :--- | :--- |
| `/` | Splash Screen | Layar pembuka beranimasi yang otomatis mengarahkan ke `/peta`. |
| `/peta` | Peta Publik & AQI | Kartu AQI per kelurahan, pemilih wilayah (termasuk tampilan kosong), filter penyakit (`ISPA & Diare`, `ISPA`, `Diare`), dan peta sebaran tersamarkan. |
| `/lapor` | Form Lapor Gejala | Pilih kategori penyakit, kelompok usia, jumlah orang, lokasi (GPS atau manual), ubin gejala, serta input cerita teks/suara. |
| `/lapor/memproses` | Proses AI | Tampilan *loading* saat sistem mengklasifikasikan cerita keluhan warga. |
| `/lapor/konfirmasi` | Konfirmasi AI | Tinjau gejala hasil deteksi sebelum mengirim laporan. |
| `/lapor/hasil` | Kartu Hasil | Konfirmasi laporan terkirim beserta informasi AQI dan saran kesehatan. |
| `/lapor/kendala` | State Kendala | Halaman pemulihan saat GPS atau jaringan bermasalah. |
| `/klinik` | Puskesmas Terdekat | Daftar Puskesmas sekitar dengan jarak, jam buka, dan tautan Google Maps. |
| `/petugas/login` | Login Petugas | Portal masuk berbasis peran untuk petugas Puskesmas. |
| `/petugas` | Dasbor Petugas | Dasbor responsif mobile & desktop berisi peta klaster aktif, ringkasan prioritas, dan filter. |
| `/petugas/klaster/[id]` | Detail Klaster | Grafik tren 7 hari (Kasus vs AQI), ringkasan AI, dan progres tahap penanganan (`Baru` → `Dipantau` → `Verifikasi` → `Selesai`). |
| `/petugas/laporan` | Daftar Laporan | Pantauan laporan masuk warga untuk petugas. |
| `/petugas/tren` | Analitik Tren | Visualisasi tren kasus penyakit dan kualitas udara. |
| `/petugas/akun` | Akun Petugas | Detail profil, kelurahan tugas, dan pengelolaan sesi. |

---

## API Backend & Real-Time Engine

Seluruh endpoint REST dipasang di bawah `/api` (dan memiliki alias di `/`). Untuk detail skema *request/response* dan contoh lengkap, lihat [`backend/README.md`](./backend/README.md).

| Domain | Endpoint |
| :--- | :--- |
| **Health & Autentikasi** | `GET /api/health`, `POST /api/auth/login`, `GET /api/auth/me` |
| **Laporan & Peta Publik** | `POST /api/reports` *(rate limit 1 jam per perangkat + upsert)*, `GET /api/map` *(koordinat disamarkan 100–200 m)* |
| **AQI & Analitik Risiko** | `GET /api/aqi?lat=&lng=`, `GET /api/analytics/risk-scores`, `POST /api/analytics/risk-scores/compute`, `GET /api/analytics/hotspots` |
| **Klaster & Ekspor** | `GET /api/clusters`, `GET /api/clusters/:id`, `POST /api/clusters/detect`, `PATCH /api/clusters/:id`, `GET /api/export/:clusterId` *(streaming CSV)* |
| **Generative AI** | `POST /api/ai/classify`, `GET /api/clusters/:id/summary` |
| **Data Master (Admin)** | CRUD `/api/kelurahans`, CRUD `/api/officers`, `PATCH /api/officers/:id/assign-kelurahan` |

### Event Socket.io (Petugas Terautentikasi)

Petugas terhubung menggunakan token JWT (`auth: { token }`) dan otomatis bergabung ke room `officers`, `role:<role>`, serta `kelurahan:<id>`:
- `connection:authenticated` — Konfirmasi koneksi beserta profil petugas dan daftar room
- `report:new` — Siaran laporan warga baru (dengan koordinat presisi untuk petugas)
- `cluster:detected` — Dipancarkan saat siklus DBSCAN mendeteksi atau memperbarui klaster
- `cluster:updated` — Dipancarkan saat petugas mengubah status atau penugasan klaster

---

## Cara Menjalankan

### Prasyarat

- **Node.js** `>= 20 LTS`
- **pnpm** `>= 10` *(atau `npm`)*
- **MongoDB** (lokal `127.0.0.1:27017` atau MongoDB Atlas) — *wajib untuk backend*
- **Redis** (lokal `127.0.0.1:6379` atau Redis Cloud) — *disarankan untuk cache, skor risiko `O(1)`, dan rate limit; backend tetap berjalan jika Redis nonaktif*

### 1. Menjalankan Frontend

```bash
cd frontend
pnpm install
pnpm dev
```

Buka **http://localhost:3000** di browser Anda.

```bash
# Build produksi
pnpm build
pnpm start
```

### 2. Menjalankan Backend

```bash
cd backend
pnpm install
cp .env.example .env
pnpm dev
```

Server API dan Socket.io berjalan di **http://localhost:4000**. Pastikan server aktif dengan:

```bash
curl http://localhost:4000/api/health
```

### Konfigurasi Environment (`.env`)

Sesuaikan `backend/.env` berdasarkan [`backend/.env.example`](./backend/.env.example):

| Variabel | Default | Keterangan |
| :--- | :--- | :--- |
| `PORT` | `4000` | Port server HTTP dan Socket.io |
| `NODE_ENV` | `development` | Mode lingkungan aplikasi |
| `CORS_ORIGIN` | `*` | Origin frontend yang diizinkan |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/respirawatch` | URI koneksi MongoDB |
| `REDIS_URL` | `redis://127.0.0.1:6379` | URI koneksi Redis |
| `JWT_SECRET` | *(ubah saat produksi)* | Kunci rahasia penandatanganan JWT HS256 |
| `JWT_EXPIRES_IN` | `8h` | Masa berlaku token JWT petugas |
| `GEMINI_API_KEY` | *(opsional)* | Kunci Google Gemini API (otomatis ke mode heuristik jika kosong) |
| `GEMINI_MODEL` | `gemini-flash-latest` | Nama model Gemini yang digunakan |
| `NASA_FIRMS_MAP_KEY` | *(opsional)* | Kunci NASA FIRMS untuk titik panas satelit |
| `REPORT_RATE_LIMIT_WINDOW_MS` | `3600000` | Jeda pengiriman laporan per perangkat (1 jam) |
| `REPORT_RATE_LIMIT_MAX` | `1` | Maksimal laporan per `device_hash` dalam satu jeda |

### Seeding Database & Akun Demo

Jalankan dari direktori `backend/`:

```bash
pnpm seed          # Seed penuh (8 kelurahan, 8 petugas, 8 grid, 105 laporan) + diagnostik sistem
pnpm seed:append   # Seed tanpa menghapus data yang sudah ada
pnpm seed:officers # Seed minimal (3 kelurahan & 3 petugas)
```

Akun petugas bawaan hasil seed:

| Peran | Email | Kata Sandi |
| :--- | :--- | :--- |
| `admin` | `admin@respirawatch.id` | `Password123!` |
| `field_officer` | `field@respirawatch.id` | `Password123!` |
| `health_analyst` | `analyst@respirawatch.id` | `Password123!` |

---

## Dokumentasi Tambahan

- **Dokumentasi Teknis Backend:** [`backend/README.md`](./backend/README.md)
- **Catatan & Titik Integrasi Frontend:** [`frontend/README.md`](./frontend/README.md)
- **Dokumen Kebutuhan Produk (PRD):** [`backend/PRD.md`](./backend/PRD.md)
- **Koleksi API (Bruno):** [`respirawatch-api-documentation/`](./respirawatch-api-documentation/)

---

## Lisensi

Proyek ini dilisensikan di bawah **GNU General Public License v3.0** — lihat berkas [`LICENSE`](./LICENSE) untuk informasi lengkap.
