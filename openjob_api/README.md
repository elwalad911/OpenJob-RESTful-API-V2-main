# OpenJob API

Backend RESTful API untuk platform lowongan kerja OpenJob, dibangun dengan Node.js, Express.js 5, PostgreSQL, node-pg-migrate, Joi, JWT, Redis (caching), RabbitMQ (producer), dan Multer (upload dokumen PDF).

Proyek ini adalah proyek **API + Producer** yang berdiri sendiri. Pengiriman email notifikasi ditangani oleh proyek terpisah `../openjob_consumer`.

## 1. Teknologi

- Node.js (>= 18)
- Express.js 5
- PostgreSQL (`pg`)
- node-pg-migrate (migrasi database)
- Joi (validasi payload)
- jsonwebtoken (access & refresh token)
- bcrypt (hash password)
- dotenv (environment variable)
- redis (cache, TTL 3600 detik)
- amqplib (RabbitMQ producer, queue `application:notifications`)
- multer (upload dokumen PDF, maksimal 5 MB)

## 2. Struktur Proyek

```
openjob_api/
├── migrations/
│   ├── <timestamp>_create-tables.js
│   └── <timestamp>_add-documents-and-job-owner.js
├── src/
│   ├── db.js                      # Connection pool PostgreSQL
│   ├── server.js                  # Entry point Express + error handler global
│   ├── middlewares/
│   │   ├── async-handler.js
│   │   ├── auth.js                # Verifikasi Bearer Access Token (401)
│   │   ├── error.js               # Global error handler (termasuk kode PostgreSQL)
│   │   ├── upload.js              # Multer upload PDF (5 MB) -> uploads/documents
│   │   └── validate.js            # Validasi Joi (400)
│   ├── routes/
│   │   ├── index.js
│   │   ├── users.js
│   │   ├── authentications.js
│   │   ├── companies.js
│   │   ├── categories.js
│   │   ├── jobs.js
│   │   ├── applications.js
│   │   ├── bookmarks.js
│   │   ├── profile.js
│   │   └── documents.js
│   ├── schemas/
│   │   └── *.js
│   ├── services/
│   │   ├── cache-service.js       # Redis cache (graceful fallback)
│   │   └── rabbitmq-service.js    # Producer RabbitMQ
│   └── utils/
│       ├── id.js
│       ├── http-error.js
│       ├── response.js
│       └── token.js
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

Folder `uploads/documents` dibuat otomatis saat runtime dan diabaikan git.

## 3. Persyaratan

- Node.js 18 atau lebih baru.
- PostgreSQL yang sedang berjalan.
- Redis yang sedang berjalan (untuk caching; jika mati API tetap melayani dari database).
- RabbitMQ yang sedang berjalan (jika mati `POST /applications` tetap sukses 201).

## 4. Konfigurasi `.env`

Salin `.env.example` menjadi `.env`, lalu sesuaikan nilainya:

```env
# PostgreSQL
PGUSER=postgres
PGPASSWORD=postgres
PGDATABASE=openjob
PGHOST=localhost
PGPORT=5432

# HTTP Server
HOST=localhost
PORT=3000

# JWT
ACCESS_TOKEN_KEY=ubah-access-token-key-ini
REFRESH_TOKEN_KEY=ubah-refresh-token-key-ini

# Redis (caching)
REDIS_HOST=localhost
REDIS_PORT=6379
# REDIS_PASSWORD=          # opsional, hanya dipakai jika diisi

# RabbitMQ (message queue)
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest
# AMQP_URL=amqp://guest:guest@localhost:5672   # alternatif jika RABBITMQ_HOST tidak diset
```

`PGDATABASE` harus menunjuk ke database yang sudah dibuat:

```sql
CREATE DATABASE openjob;
```

## 5. Menjalankan Aplikasi

```bash
# 1. Install dependency
npm install

# 2. Siapkan .env (lihat bagian 4)
#    Windows (PowerShell): Copy-Item .env.example .env
#    Linux / macOS:      cp .env.example .env

# 3. Jalankan migrasi database (membuat semua tabel)
npm run migrate

# 4. Jalankan REST API
npm run start:dev
```

Rollback migrasi: `npm run migrate:down`.

Server berjalan di `http://localhost:3000` (sesuai `.env`). Health check: `GET /`.

## 6. Script NPM

| Script | Perintah | Fungsi |
|---|---|---|
| `npm start` | `node src/server.js` | Menjalankan REST API |
| `npm run start:dev` | `node src/server.js` | Menjalankan REST API (dev) |
| `npm run migrate` | `node-pg-migrate up --envPath .env` | Menjalankan migrasi database |
| `npm run migrate:up` | `node-pg-migrate up --envPath .env` | Menjalankan migrasi database |
| `npm run migrate:down` | `node-pg-migrate down --envPath .env` | Rollback satu migrasi |
| `npm run migrate:create` | `node-pg-migrate create --envPath .env` | Membuat file migrasi baru |

## 7. Format Response

Sukses:

```json
{
  "status": "success",
  "message": "Operasi berhasil",
  "data": {}
}
```

Gagal:

```json
{
  "status": "failed",
  "message": "\"email\" is required"
}
```

## 8. Daftar Endpoint

### Users

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| POST | `/users` | - | Registrasi user baru |
| GET | `/users/:id` | - | Detail user (di-cache: `user:<id>`) |
| PUT | `/users/:id` | Bearer | Perbarui `name`/`email` milik sendiri |

### Authentications

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| POST | `/authentications` | - | Login, menghasilkan `accessToken` & `refreshToken` |
| PUT | `/authentications` | - | Perbarui `accessToken` dari `refreshToken` |
| DELETE | `/authentications` | Bearer | Logout (hapus refresh token) |

### Companies

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| GET | `/companies` | - | Daftar company |
| GET | `/companies/:id` | - | Detail company (di-cache: `company:<id>`) |
| POST | `/companies` | Bearer | Tambah company |
| PUT | `/companies/:id` | Bearer | Ubah company |
| DELETE | `/companies/:id` | Bearer | Hapus company |

### Categories

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| GET | `/categories` | - | Daftar category |
| GET | `/categories/:id` | - | Detail category |
| POST | `/categories` | Bearer | Tambah category |
| PUT | `/categories/:id` | Bearer | Ubah category |
| DELETE | `/categories/:id` | Bearer | Hapus category |

### Jobs

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| GET | `/jobs` | - | Daftar job + filter `?title=` & `?company-name=` |
| GET | `/jobs/:id` | - | Detail job |
| GET | `/jobs/company/:companyId` | - | Job berdasarkan company |
| GET | `/jobs/category/:categoryId` | - | Job berdasarkan category |
| POST | `/jobs` | Bearer | Tambah job (`owner_id` diisi dari user login) |
| PUT | `/jobs/:id` | Bearer | Ubah job |
| DELETE | `/jobs/:id` | Bearer | Hapus job |
| POST | `/jobs/:jobId/bookmark` | Bearer | Bookmark job |
| GET | `/jobs/:jobId/bookmark/:id` | Bearer | Detail bookmark |
| DELETE | `/jobs/:jobId/bookmark` | Bearer | Hapus bookmark |

### Applications

Seluruh endpoint membutuhkan Bearer Access Token.

| Method | Endpoint | Keterangan |
|---|---|---|
| POST | `/applications` | Kirim lamaran (response 201 berisi `id, user_id, job_id, status, created_at, updated_at`) |
| GET | `/applications` | Semua lamaran (bisa `?userId=` / `?jobId=`) |
| GET | `/applications/:id` | Detail lamaran (di-cache: `application:<id>`) |
| GET | `/applications/user/:userId` | Lamaran milik user (di-cache: `applications:user:<userId>`) |
| GET | `/applications/job/:jobId` | Lamaran untuk job (di-cache: `applications:job:<jobId>`) |
| PUT | `/applications/:id` | Ubah status lamaran (hanya pemilik) |
| DELETE | `/applications/:id` | Hapus lamaran (hanya pemilik) |

Saat `POST /applications` berhasil, event `{ "application_id": "<id>" }` dikirim ke RabbitMQ queue `application:notifications`. Proyek terpisah `openjob_consumer` mengambil pesan tersebut, membaca data lamaran + pemilik lowongan dari database, lalu mengirim email notifikasi ke email pemilik lowongan.

### Bookmarks

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| GET | `/bookmarks` | Bearer | Bookmark milik user login (di-cache: `bookmarks:user:<userId>`) |
| GET | `/profile/bookmarks` | Bearer | Bookmark milik user login (profil, tidak di-cache) |

### Profile

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| GET | `/profile` | Bearer | Profil user yang login |
| GET | `/profile/applications` | Bearer | Lamaran user yang login (15 kolom, tidak di-cache) |
| GET | `/profile/bookmarks` | Bearer | Bookmark milik user login |

### Documents (Upload & View PDF)

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| POST | `/documents` | Bearer | Upload PDF (field `document`, maks 5 MB) |
| GET | `/documents` | - | Daftar dokumen |
| GET | `/documents/:id` | - | Tampilkan file PDF (`Content-Disposition: inline`) |
| DELETE | `/documents/:id` | Bearer | Hapus dokumen (hanya pemilik) |

## 9. Caching Redis

- TTL cache: 3600 detik (1 jam).
- Setiap endpoint yang di-cache mengembalikan header `X-Data-Source: cache` (dari Redis) atau `X-Data-Source: database` (dari PostgreSQL).
- Response 404/error tidak pernah disimpan ke Redis.
- Jika Redis tidak tersedia, API tetap melayani request dari database (graceful fallback).
- Invalidasi cache dilakukan otomatis saat data terkait diubah/dihapus.

## 10. Catatan Perilaku Penting

- Request tanpa header `Authorization: Bearer <token>` pada endpoint terproteksi menghasilkan 401.
- Payload tidak valid menghasilkan 400 dari Joi.
- Pelanggaran constraint PostgreSQL (mis. email duplikat, UNIQUE `user_id` + `job_id`) dipetakan menjadi 400.
- ID tidak valid pada endpoint detail menghasilkan 404.
- Access token berlaku 3 jam, refresh token 7 hari.
- Jika RabbitMQ mati, `POST /applications` tetap mengembalikan 201 (publish dilewati dengan graceful logging).
