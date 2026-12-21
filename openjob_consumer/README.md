# OpenJob Consumer

Proyek Node.js standalone untuk mengonsumsi pesan dari RabbitMQ queue `application:notifications`, mengambil data lamaran dari PostgreSQL, lalu mengirim email notifikasi ke pemilik lowongan menggunakan Nodemailer.

Proyek ini berdiri sendiri (standalone) dan tidak mengimpor modul apa pun dari luar folder ini.

## Persyaratan

- Node.js 18 atau lebih baru (kompatibel Node.js 22 LTS).
- PostgreSQL yang sama dengan proyek API.
- RabbitMQ yang sedang berjalan.
- SMTP server (mis. Mailtrap).

## Konfigurasi `.env`

Salin `.env.example` menjadi `.env`, lalu sesuaikan:

```env
PGUSER=postgres
PGPASSWORD=postgres
PGDATABASE=openjob
PGHOST=localhost
PGPORT=5432

RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest

MAIL_HOST=sandbox.smtp.mailtrap.io
MAIL_PORT=2525
MAIL_USER=
MAIL_PASSWORD=
```

Windows (PowerShell): `Copy-Item .env.example .env`
Linux / macOS: `cp .env.example .env`

## Install & Jalankan

```bash
npm install
npm run start:dev
```

Atau jalankan langsung dengan `npm start` / `node src/consumer.js`.

## Alur Kerja

1. Proyek API mem-publish event `{ "application_id": "<id>" }` ke queue `application:notifications` saat `POST /applications` berhasil.
2. Consumer mengambil pesan, menjalankan query JOIN `applications`, `users` (pelamar), `jobs`, dan `users` (pemilik lowongan `j.owner_id`).
3. Email dikirim HANYA ke `owner_email` berisi nama pelamar, email pelamar, judul lowongan, dan tanggal lamaran.
4. Pesan di-`ack` bila berhasil, atau `nack(msg, false, false)` bila gagal agar tidak terjadi requeue tak terbatas.
5. `SIGINT` / `SIGTERM` menutup channel, koneksi RabbitMQ, dan pool PostgreSQL secara graceful.

