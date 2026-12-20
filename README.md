# OpenJob-RESTful-API-V2
Berdasarkan feedback dari pengguna, ada beberapa fitur yang sangat diharapkan seperti fitur untuk mengupload berkas CV/Resume yang berformat PDF. Selain itu, perlu untuk meningkatkan performa RESTful API OpenJob agar meningkatkan pengalaman pengguna.
OpenJob RESTful API V1
Backend RESTful API untuk platform lowongan kerja OpenJob, dibangun dengan Node.js, Express.js, PostgreSQL, node-pg-migrate, Joi, dan JWT. Proyek ini merupakan submission kelas Dicoding "Belajar Back-End Pemula dengan JavaScript" / jalur Back-End Lanjut.

Seluruh endpoint sudah diuji terhadap collection Postman resmi OpenJob V1:

Metrik	Hasil
Requests	113 / 113 lulus
Assertions	296 / 296 lulus
Test scripts	111 / 111 lulus
1. Teknologi
Node.js (>= 18)
Express.js 5
PostgreSQL
node-pg-migrate (migrasi database)
Joi (validasi payload)
jsonwebtoken (access & refresh token)
bcrypt (hash password)
dotenv (environment variable)
2. Struktur Proyek
.
├── migrations/
│   └── <timestamp>_create-tables.js
├── src/
│   ├── db.js                      # Connection pool PostgreSQL
│   ├── server.js                  # Entry point Express + error handler global
│   ├── middlewares/
│   │   ├── async-handler.js
│   │   ├── auth.js                # Verifikasi Bearer Access Token (401)
│   │   ├── error.js               # Global error handler (termasuk kode PostgreSQL)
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
│   │   └── profile.js
│   ├── schemas/
│   │   ├── user-schema.js
│   │   ├── authentication-schema.js
│   │   ├── company-schema.js
│   │   ├── category-schema.js
│   │   ├── job-schema.js
│   │   └── application-schema.js
│   └── utils/
│       ├── id.js                  # Generator UUID (crypto.randomUUID)
│       ├── http-error.js
│       ├── response.js
│       └── token.js
├── .env
├── .env.example
├── .gitignore
├── ERD-OpenJob-versi-1.md        # Diagram relasi (Mermaid) untuk file PNG
├── package.json
└── README.md

3. Persyaratan
Node.js versi 18 atau lebih baru.
PostgreSQL yang sedang berjalan.
4. Instalasi
# 1. Install dependency
npm install

# 2. Salin konfigurasi environment
#    Windows (PowerShell)
Copy-Item .env.example .env
#    Linux / macOS
cp .env.example .env

Sesuaikan isi .env:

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
ACCESS_TOKEN_KEY=super-secret-access-token-key-openjob-v1
REFRESH_TOKEN_KEY=super-secret-refresh-token-key-openjob-v1

Penting: PGDATABASE harus menunjuk ke database yang sudah dibuat. Jika belum ada, buat dulu:

createdb -U postgres openjob

atau melalui psql:

CREATE DATABASE openjob;

5. Migrasi Database
# Membuat seluruh tabel (users, companies, categories, jobs,
# applications, bookmarks, authentications)
npm run migrate

# Rollback satu migrasi
npm run migrate:down

# Membuat file migrasi baru
npm run migrate:create nama-migrasi

Tabel yang dibuat:

Tabel	Keterangan
users	Data user (password di-hash dengan bcrypt)
companies	Data perusahaan
categories	Data kategori pekerjaan
jobs	Lowongan kerja (FK ke companies, categories)
applications	Lamaran kerja (FK ke users, jobs, UNIQUE user_id + job_id)
bookmarks	Bookmark lowongan (FK ke users, jobs, UNIQUE user_id + job_id)
authentications	Refresh token yang aktif
Diagram relasi lengkap (Mermaid + deskripsi teks) tersedia di ERD-OpenJob-versi-1.md. Kode Mermaid di file tersebut dapat dirender di https://mermaid.live lalu diekspor menjadi ERD-OpenJob-versi-1.png.

6. Menjalankan Server
npm run start:dev
# atau
npm start

Server berjalan di http://localhost:3000 (sesuai .env).

Health check:

GET http://localhost:3000/

7. Format Response
Sukses

{
  "status": "success",
  "message": "User berhasil ditambahkan",
  "data": {
    "id": "f2b0c1c4-..."
  }
}

Gagal

{
  "status": "failed",
  "message": "\"email\" is required"
}

8. Daftar Endpoint
Users
Method	Endpoint	Auth	Keterangan
POST	/users	-	Registrasi user baru
GET	/users/:id	-	Detail user
Body registrasi:

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123",
  "role": "user"
}

Authentications
Method	Endpoint	Auth	Keterangan
POST	/authentications	-	Login, menghasilkan accessToken & refreshToken
PUT	/authentications	-	Perbarui accessToken dari refreshToken
DELETE	/authentications	Bearer	Logout (hapus refresh token)
Login:

{
  "email": "john@example.com",
  "password": "password123"
}

Refresh / Logout:

{
  "refreshToken": "<refresh token>"
}

Companies
Method	Endpoint	Auth	Keterangan
GET	/companies	-	Daftar company
GET	/companies/:id	-	Detail company
POST	/companies	Bearer	Tambah company
PUT	/companies/:id	Bearer	Ubah company
DELETE	/companies/:id	Bearer	Hapus company
{
  "name": "Tech Corp Indonesia",
  "location": "Jakarta",
  "description": "Leading technology company in Indonesia"
}

Categories
Method	Endpoint	Auth	Keterangan
GET	/categories	-	Daftar category
GET	/categories/:id	-	Detail category
POST	/categories	Bearer	Tambah category
PUT	/categories/:id	Bearer	Ubah category
DELETE	/categories/:id	Bearer	Hapus category
{
  "name": "Software Engineering"
}

Jobs
Method	Endpoint	Auth	Keterangan
GET	/jobs	-	Daftar job + filter ?title= & ?company-name=
GET	/jobs/:id	-	Detail job
GET	/jobs/company/:companyId	-	Job berdasarkan company
GET	/jobs/category/:categoryId	-	Job berdasarkan category
POST	/jobs	Bearer	Tambah job
PUT	/jobs/:id	Bearer	Ubah job
DELETE	/jobs/:id	Bearer	Hapus job
POST	/jobs/:jobId/bookmark	Bearer	Bookmark job
GET	/jobs/:jobId/bookmark/:id	Bearer	Detail bookmark
DELETE	/jobs/:jobId/bookmark	Bearer	Hapus bookmark
Pencarian:

GET /jobs?title=Backend
GET /jobs?company-name=Tech%20Corp
GET /jobs?title=Developer&company-name=Tech

Pencarian menggunakan ILIKE (case-insensitive, partial match), dan setiap job menyertakan company_name.

Body job:

{
  "company_id": "<uuid company>",
  "category_id": "<uuid category>",
  "title": "Senior Backend Developer",
  "description": "We are looking for experienced backend developer",
  "job_type": "full-time",
  "experience_level": "senior",
  "location_type": "remote",
  "location_city": "Jakarta",
  "salary_min": 15000000,
  "salary_max": 25000000,
  "is_salary_visible": true,
  "status": "open"
}

Nilai status: open atau close.

Applications
Seluruh endpoint membutuhkan Bearer Access Token.

Method	Endpoint	Keterangan
POST	/applications	Kirim lamaran
GET	/applications	Semua lamaran (bisa ?userId= / ?jobId=)
GET	/applications/:id	Detail lamaran
GET	/applications/user/:userId	Lamaran milik user
GET	/applications/job/:jobId	Lamaran untuk job
PUT	/applications/:id	Ubah status lamaran
DELETE	/applications/:id	Hapus lamaran
{
  "user_id": "<uuid user>",
  "job_id": "<uuid job>",
  "status": "pending"
}

Nilai status: pending, accepted, rejected. user_id harus sama dengan user pemilik access token (jika tidak: 403).

Bookmarks
Method	Endpoint	Auth	Keterangan
GET	/bookmarks	Bearer	Semua bookmark milik user
GET	/profile/bookmarks	Bearer	Bookmark milik user (profil)
Profile
Method	Endpoint	Auth	Keterangan
GET	/profile	Bearer	Profil user yang login
GET	/profile/applications	Bearer	Lamaran user yang login
GET	/profile/bookmarks	Bearer	Bookmark user yang login
9. Catatan Perilaku Penting
Request tanpa header Authorization: Bearer <token> pada endpoint terproteksi menghasilkan 401 dengan { "status": "failed", ... }.
Payload tidak valid menghasilkan 400 dari Joi.
Pelanggaran constraint PostgreSQL (mis. email duplikat, UNIQUE user_id + job_id) dipetakan menjadi 400.
ID tidak valid (mis. xxx) pada endpoint detail menghasilkan 404.
ID tidak valid pada endpoint list/filter (/jobs/company/xxx, /jobs/category/xxx, /applications/user/xxx, /applications/job/xxx) menghasilkan 200 dengan array kosong, bukan error.
Access token berlaku 3 jam, refresh token 7 hari.
10. Pengujian dengan Postman
Jalankan server: npm run start:dev.
Import OpenJob API V1.postman_collection.json dan environment OpenJob API.postman_environment.json.
Pastikan variable port pada environment bernilai 3000.
Jalankan collection secara berurutan (Collection Runner) agar variable userId, companyId, jobId, dan lainnya terisi otomatis.
11. Script NPM
Script	Perintah	Fungsi
npm start	node src/server.js	Menjalankan server
npm run start:dev	node src/server.js	Menjalankan server (dev)
npm run migrate	node-pg-migrate up --envPath .env	Migrasi database
npm run migrate:down	node-pg-migrate down --envPath .env	Rollback
npm run migrate:create	node-pg-migrate create --envPath .env	Buat migrasi baru
