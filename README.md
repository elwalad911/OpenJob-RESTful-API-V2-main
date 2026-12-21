# OpenJob-RESTful-API-V2

Repositori ini berisi **dua proyek Node.js standalone** yang terpisah:

```
.
├── openjob_api/        # REST API Express + Redis cache + RabbitMQ Producer + Multer PDF
├── openjob_consumer/   # RabbitMQ Consumer + Nodemailer (pengirim email notifikasi)
├── .gitignore
└── README.md
```

- `openjob_api` memiliki `package.json` dan dependency sendiri (tanpa `nodemailer`).
- `openjob_consumer` 100% standalone, tidak mengimpor apa pun dari `openjob_api`.

## Persyaratan

- Node.js 18 atau lebih baru (kompatibel Node.js 22 LTS).
- PostgreSQL, Redis, RabbitMQ, dan SMTP server (mis. Mailtrap) yang sedang berjalan.

## 1. Menjalankan `openjob_api`

```bash
cd openjob_api
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
# sesuaikan isi .env (PostgreSQL, JWT, Redis, RabbitMQ)
npm run migrate
npm run start:dev
```

API berjalan di `http://localhost:3000` (sesuai `.env`). Detail endpoint ada di `openjob_api/README.md`.

## 2. Menjalankan `openjob_consumer`

Buka terminal terpisah:

```bash
cd openjob_consumer
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
# sesuaikan isi .env (PostgreSQL, RabbitMQ, MAIL_*)
npm run start:dev
```

Consumer menunggu pesan pada queue `application:notifications`. Saat `POST /applications` berhasil, API mem-publish `{ "application_id": "<id>" }`; consumer mengambil data lamaran dari database lalu mengirim email notifikasi hanya ke email pemilik lowongan.

## Catatan

- File `.env` tidak di-commit (diabaikan oleh `.gitignore`).
- Folder `openjob_api/uploads/` dibuat otomatis saat runtime dan diabaikan git.
- Jika RabbitMQ mati, `POST /applications` tetap mengembalikan 201 (publish dilewati dengan graceful logging).
- Jika Redis mati, API tetap melayani dari database (graceful fallback).
