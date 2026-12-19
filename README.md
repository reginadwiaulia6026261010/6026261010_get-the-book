# Get The Book — Sistem Pengajuan Membership (Pure Node.js SOA)

Versi **Pure Node.js** dari implementasi **Use Case UC-01: Pengajuan Membership** aplikasi **Get The Book**.

Seluruh mekanisme backend dibangun menggunakan **modul bawaan Node.js** tanpa Express, Multer, CORS, Dotenv, Bcrypt, maupun library JWT (hanya menggunakan 1 dependensi yaitu driver `pg` untuk koneksi PostgreSQL):

- `node:http` & `src/core/router.js` — HTTP server, REST API router dinamis (`:param`), CORS, & error handler
- `src/core/multipart.js` — Parser `multipart/form-data` berbasis `Buffer` murni (validasi JPG/PNG `415` & ukuran maks 5 MB `413`)
- `src/core/security.js` — Hashing password `crypto.scryptSync` + `timingSafeEqual` & JWT HS256 via `crypto.createHmac('sha256')`
- `src/config/env.js` — Pembaca `.env` murni dengan `node:fs`
- `src/core/staticServer.js` — Static file server & SPA fallback (`/admin`) untuk frontend HTML/CSS/Vanilla JS
- `src/services/` — 7 layanan SOA modular sesuai Tugas 10

## Cara Menjalankan
```bash
npm install
npm run db:setup
npm start
```

- **Halaman Pengguna (Sign In & Sign Up):** http://localhost:3000/
- **Portal Khusus Admin Verifikator:** http://localhost:3000/admin

> **Catatan jika memakai database `get_the_book` yang sama dengan versi Express:**
> Jalankan `npm run db:setup` sekali agar hash password akun bawaan (`regina22its` & `admin`) otomatis diperbarui ke format `scrypt` Pure Node.js.

## Akun Pengujian Bawaan
- **Pengguna:** `regina22its` / `password123`
- **Admin Verifikator:** `admin` / `admin123`
