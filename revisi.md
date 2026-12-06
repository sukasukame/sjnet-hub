# Rencana Revisi & Deployment: SJnet Hub (GitHub + Vercel Domain)

## 1. Tujuan Perubahan
Mempublikasikan repositori **SJnet Hub** ke GitHub dan mendeploy-nya ke Vercel dengan target domain **`sjnet.vercel.app`**, yang langsung menampilkan aplikasi Google Apps Script live milik pengguna (`https://script.google.com/macros/s/AKfycbwQAcGO0b4XgAn6K8awOW8njjCW3BIjp4OjlvH4pP8Y9T5qxmqTu-ZiR5aR0IozXmV1/exec`).

## 2. Analisis Teknis & Pendekatan Arsitektur
- **Mengapa tidak langsung memajang `index.html` Apps Script ke Vercel?**
  File `sjnet-hub/index.html` menggunakan `google.script.run` yang hanya berjalan di dalam environment Web App Google Apps Script (`/exec`).
- **Solusi yang Dipilih (Zero-Redeploy Apps Script):**
  - Menambahkan direktori khusus `sjnet-hub/public/index.html` sebagai halaman **Fullscreen Responsive Wrapper** (`100dvh` tanpa scroll ganda) yang memuat URL `/exec` Google Apps Script pengguna dengan atribut `allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"` dan `referrerpolicy="strict-origin-when-cross-origin"`.
  - Menambahkan `sjnet-hub/vercel.json` dengan `"outputDirectory": "public"` serta header keamanan (`Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`).
  - Dengan cara ini, URL di browser tetap rapi (`https://sjnet.vercel.app`), seluruh fitur Paket Internet, Modal Video YouTube, Login Admin, dan Google Sheets tetap berjalan 100% normal di Apps Script tanpa mengubah `code.gs`.
- **Catatan Ketersediaan Domain `.vercel.app`:**
  Domain `sjnet.vercel.app` bersifat global di Vercel. Saat pembuatan proyek/assign alias `sjnet.vercel.app` dijalankan, jika nama subdomain `sjnet` masih tersedia secara global maka domain akan langsung aktif di `https://sjnet.vercel.app`. Jika sudah diklaim pengguna Vercel lain secara global, sistem akan melaporkan statusnya apa adanya dan menawarkan alternatif nama domain (misal `sjnet-hub.vercel.app`).

## 3. Daftar Berkas yang Akan Ditambahkan (di `sjnet-hub/`)
1. `sjnet-hub/.gitignore` — Mengabaikan `.vercel/`, `.env.local`, dan file sementara agar tidak ikut ter-push ke GitHub.
2. `sjnet-hub/README.md` — Dokumentasi ringkas projek SJnet Hub, link demo Vercel, dan struktur file Apps Script.
3. `sjnet-hub/vercel.json` — Konfigurasi Vercel (`outputDirectory: "public"`, `cleanUrls: true`, dan header keamanan).
4. `sjnet-hub/public/index.html` — Halaman wrapper responsif (HP, iPad, PC) yang membungkus URL `/exec` Google Apps Script.

*Catatan: Berkas inti Apps Script (`code.gs`, `setup.gs`, `index.html`, `prd.md`) tidak diubah fungsinya.*

## 4. Langkah Eksekusi Otomatis (Setelah Persetujuan)
1. Membuat `.gitignore`, `README.md`, `vercel.json`, dan `public/index.html` di dalam `sjnet-hub/`.
2. Inisialisasi Git di `sjnet-hub/`, commit seluruh berkas projek, dan buat repositori GitHub via `gh repo create` pada akun `sukasukame` lalu push ke `main`.
3. Membuat / menautkan proyek Vercel bernama `sjnet` (pada tim `masdiibae`) dan melakukan deploy production (`vercel.cmd --prod`).
4. Memasang/memverifikasi domain produksi `sjnet.vercel.app` dan melaporkan URL final yang siap dibuka beserta link repo GitHub.
