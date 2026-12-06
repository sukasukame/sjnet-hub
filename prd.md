# Product Requirements Document (PRD): SJnet Hub

================================================================================
ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)
================================================================================

## 1. Nama Projek & Problem Statement
- **Nama Aplikasi:** **SJnet Hub**
- **Pemilik & Target Pengguna:** Owner RT RW Net untuk seluruh klien/pelanggannya.
- **Masalah yang Diselesaikan:**
  Klien RT RW Net sering kesulitan melihat daftar paket internet terbaru beserta harganya secara rapi, dan sering menanyakan hal teknis dasar (cara ganti password WiFi, mengatasi koneksi lambat, cek perangkat, info jaringan) secara berulang ke chat Owner. **SJnet Hub** menyatukan katalog paket internet terkini (langsung terhubung ke tombol order/konsultasi WhatsApp) dan pusat video edukasi YouTube yang dapat diputar langsung di dalam aplikasi, dengan panel Admin khusus untuk mengelola konten tanpa menyentuh kode program.
- **Target Platform & Arsitektur:**
  100% **Google Apps Script Web App (`HtmlService`)** + **Google Sheets** sebagai database, menggunakan arsitektur **Monolith (3 file utama)** di folder `sjnet-hub/`.

---

## 2. Peran Pengguna (User Roles)
1. **Klien / Pengunjung Publik (Viewer):**
   - Membuka aplikasi langsung tanpa login.
   - Melihat dan mencari daftar **Paket Internet Terkini** yang aktif, lalu mengklik tombol **"Pilih / Chat WhatsApp"** untuk menghubungi Owner dengan pesan otomatis sesuai paket pilihan.
   - Membuka halaman **Edukasi**, mencari atau memfilter video berdasarkan topik/kategori, dan mengklik kartu video untuk memutar video YouTube langsung di **Modal Video Player** di dalam aplikasi.
2. **Administrator (Owner RT RW Net):**
   - Login melalui halaman/panel **Login Admin** menggunakan **Username & Password** yang diverifikasi di backend (`ScriptProperties`).
   - Melihat ringkasan metrik (Total Paket Aktif, Total Video Aktif, Total Item Disembunyikan).
   - Mengelola **Paket Internet** (Tambah, Edit, Aktifkan/Sembunyikan, Hapus).
   - Mengelola **Video Edukasi YouTube** (Tambah link YouTube, Edit, Aktifkan/Sembunyikan, Hapus).
   - Mengelola **Pengaturan Hub & Akun Admin** (ubah Nama/Subjudul Portal, Nomor WhatsApp Owner, serta Username & Password Admin).

---

## 3. Arsitektur & Lingkungan Kerja
- **Lingkungan Hosting:** Google Apps Script Web App.
- **Database:** Google Sheets (terikat/bound pada Spreadsheet aktif atau via `SpreadsheetApp.getActiveSpreadsheet()`).
- **Struktur File (Monolith 3 File di `sjnet-hub/`):**
  1. `sjnet-hub/code.gs` — Backend controller (`doGet`, autentikasi sesi Admin via `PropertiesService` + `CacheService`, CRUD Paket Internet & Video Edukasi dengan `LockService`, pencarian/filter/pagination murni di backend, parsing ID YouTube, pengaturan hub, dan `SpreadsheetApp.flush()`).
  2. `sjnet-hub/setup.gs` — Inisialisasi database idempoten (*Safe Migration*): membuat 3 tab sheet tanpa karakter `_`, memasang header kolom baku, sinkronisasi kolom baru tanpa menghapus data lama, mengisi data awal bersyarat jika sheet kosong, dan menginisialisasi kredensial awal Admin di `ScriptProperties` jika belum ada.
  3. `sjnet-hub/index.html` — Antarmuka responsif HP, iPad, dan PC (HTML + CSS + JS dalam 1 file), desain **Clean & Modern Anti-AI** (Putih/Slate/Navy-Blue profesional ala ISP modern, ikon SVG vektor, micro-interactions, modal video player YouTube, client-side in-memory caching + Optimistic UI, modal & toast kustom, serta Safe Preview Mode).
- **Kompatibilitas Khusus Google Apps Script:**
  - `doGet(e)` mengembalikan `HtmlService.createTemplateFromFile('index').evaluate()` dengan:
    - `.setTitle('SJnet Hub — Paket Internet & Edukasi Jaringan')`
    - `.setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)`
    - `.addMetaTag('viewport', 'width=device-width, initial-scale=1.0')`
  - **YouTube Embed di Iframe Apps Script:** Menggunakan URL format `https://www.youtube.com/embed/{VIDEO_ID}?rel=0&modestbranding=1` dengan atribut `referrerpolicy="strict-origin-when-cross-origin"` dan `allowfullscreen`, disertai tombol cadangan **"Buka di YouTube"** jika video tertentu dibatasi mode embed oleh pemilik channel.
  - Dilarang menggunakan *nested template literals* (backtick bersarang) di scriptlet/render JS frontend.

---

## 4. Alur Kerja Aplikasi (User Flow)

### A. Alur Klien — Halaman Paket Internet Terkini (Halaman Default)
1. Klien membuka URL Web App **SJnet Hub**.
2. Aplikasi memuat pengaturan hub (nama, deskripsi, nomor WA aktif) dan batch pertama daftar **Paket Internet** berstatus `Aktif` dari backend (`code.gs`) lalu menyimpannya ke *in-memory cache* browser.
3. Klien dapat mengetik kata kunci di kolom pencarian (dieksekusi ke backend) atau langsung melihat grid kartu paket (1 kolom di HP, 2 kolom di iPad, 3 kolom di PC).
4. Setiap kartu paket menampilkan: Badge (misal `Terlaris` / `Populer`), Nama Paket, Kecepatan (`Mbps`), Harga per bulan (`Rp`), daftar keunggulan singkat, dan tombol **"Daftar via WhatsApp"**.
5. Saat tombol diklik, klien diarahkan ke tab baru `https://wa.me/<nomor_wa>?text=<pesan_otomatis>` yang sudah berisi nama paket, kecepatan, dan harganya.

### B. Alur Klien — Halaman Edukasi (Video YouTube + Modal Player)
1. Klien mengklik menu **Edukasi** di navigasi atas (atau navigasi bawah pada layar HP).
2. Jika data video sudah pernah dimuat di sesi tersebut, tampilan langsung muncul instan (0 detik) dari *in-memory cache* browser; jika belum, aplikasi mengambil batch pertama video berstatus `Aktif` dari backend.
3. Klien dapat memfilter video berdasarkan **Kategori** (misal: `Semua`, `Setting WiFi`, `Troubleshooting`, `Info Layanan`) atau mengetik di kolom **Pencarian** (backend search & pagination + tombol *"Muat Lebih Banyak"*).
4. Klien mengklik kartu video (menampilkan thumbnail YouTube otomatis, badge kategori, judul, dan ringkasan singkat).
5. **Modal Video Player** terbuka di tengah layar menampilkan pemutar YouTube (`iframe` 16:9 responsif), judul lengkap, deskripsi, serta tombol cadangan **"Tonton di YouTube"**.
6. Saat modal ditutup (klik tombol tutup, klik area luar modal, atau tekan `Esc`), atribut `src` iframe langsung dikosongkan agar audio/video berhenti seketika.

### C. Alur Admin — Login & Dashboard Pengelolaan
1. Admin mengklik menu **Login Admin** di bilah navigasi.
2. Muncul halaman/kartu Login Admin (form **Username** dan **Password** dengan tombol lihat/sembunyikan password).
3. Setelah submit (`event.preventDefault()`), backend memverifikasi kredensial terhadap `ScriptProperties` dan mengeluarkan `sessionToken` sementara (berlaku via `CacheService`, misal 2 jam).
4. Setelah berhasil masuk, Admin melihat **Dashboard Admin** yang terdiri dari:
   - **Ringkasan Metrik (Grid 3 Kolom):** Total Paket Aktif, Total Video Aktif, Total Item Nonaktif.
   - **3 Sub-Tab Kelola:**
     1. **Kelola Paket Internet:** Tambah Paket Baru (ID otomatis `PKT-YYYYMM-XXX`), Edit Paket, Toggle Aktif/Nonaktif, Hapus Paket.
     2. **Kelola Video Edukasi:** Tambah Video Baru (ID otomatis `VID-YYYYMM-XXX`, paste link YouTube apa saja seperti `youtu.be/...`, `watch?v=...`, `shorts/...`, otomatis diekstrak ID videonya + preview thumbnail), Edit Video, Toggle Aktif/Nonaktif, Hapus Video.
     3. **Pengaturan Hub & Akun:** Ubah Nama Hub, Subjudul/Tagline, Nomor WhatsApp Owner (format `628xxx`), serta ganti Username & Password Admin.
5. Setiap mutasi data yang sukses di backend langsung memperbarui cache lokal (*Optimistic UI* + invalidasi cache) sehingga saat Admin berpindah kembali ke halaman publik **Paket Internet** atau **Edukasi**, perubahan langsung terlihat tanpa reload halaman.

---

## 5. Desain Basis Data (Google Sheets)
Aturan Penamaan Sheet: **Dilarang menggunakan karakter underscore (`_`)**. Seluruh akses backend menggunakan konstanta pemetaan indeks kolom (`COL`) berbasis posisi kolom (`0-based`), serta membaca data menggunakan `getDisplayValues()`.

### Sheet 1: `PaketInternet`
| Indeks | Nama Kolom | Tipe Data | Keterangan & Contoh Isi |
| :---: | :--- | :--- | :--- |
| `0` (A) | `IdPaket` | String | ID unik sekuensial otomatis (`PKT-202612-001`) |
| `1` (B) | `NamaPaket` | String | Nama paket (`Paket Keluarga 20 Mbps`) |
| `2` (C) | `Kecepatan` | String | Kecepatan internet (`20 Mbps`) |
| `3` (D) | `Harga` | Number/String | Harga bulanan dalam angka bersih (`150000`) |
| `4` (E) | `Badge` | String | Label opsional (`Terlaris`, `Hemat`, `Baru`, atau kosong) |
| `5` (F) | `Fitur` | String | Keunggulan dipisah baris/koma (`Unlimited Tanpa FUP\|Stabil 24 Jam\|Gratis Konsultasi`) |
| `6` (G) | `Urutan` | Number | Angka urut tampilan (`1`, `2`, `3`) |
| `7` (H) | `Status` | String | `Aktif` atau `Nonaktif` |
| `8` (I) | `DiperbaruiPada` | String | Timestamp baku `Asia/Jakarta` (`2026-12-06 14:35:00`) |

### Sheet 2: `VideoEdukasi`
| Indeks | Nama Kolom | Tipe Data | Keterangan & Contoh Isi |
| :---: | :--- | :--- | :--- |
| `0` (A) | `IdVideo` | String | ID unik sekuensial otomatis (`VID-202612-001`) |
| `1` (B) | `JudulVideo` | String | Judul tutorial (`Cara Ganti Password WiFi Router TP-Link`) |
| `2` (C) | `Kategori` | String | Kategori video (`Setting WiFi`, `Troubleshooting`, `Info Layanan`, `Tips Jaringan`) |
| `3` (D) | `UrlYoutube` | String | Link YouTube asli yang diinput Admin |
| `4` (E) | `YoutubeId` | String | ID Video YouTube 11 karakter hasil ekstraksi otomatis (`dQw4w9WgXcQ`) |
| `5` (F) | `Deskripsi` | String | Penjelasan ringkas isi video untuk klien |
| `6` (G) | `Urutan` | Number | Angka urut tampilan (`1`, `2`, `3`) |
| `7` (H) | `Status` | String | `Aktif` atau `Nonaktif` |
| `8` (I) | `DiperbaruiPada` | String | Timestamp baku `Asia/Jakarta` (`2026-12-06 14:35:00`) |

### Sheet 3: `PengaturanHub`
| Indeks | Nama Kolom | Tipe Data | Keterangan & Contoh Isi |
| :---: | :--- | :--- | :--- |
| `0` (A) | `Kunci` | String | Kunci pengaturan (`namaHub`, `taglineHub`, `nomorWa`, `pesanWaDefault`) |
| `1` (B) | `Nilai` | String | Nilai pengaturan (`SJnet Hub`, `Internet Cepat & Edukasi Klien`, `6281234567890`, ...) |
| `2` (C) | `DiperbaruiPada` | String | Timestamp baku `Asia/Jakarta` |

### Penyimpanan Kredensial Admin (`PropertiesService`)
- Disimpan aman di `PropertiesService.getScriptProperties()`, **tidak** disimpan di Google Sheets agar tidak bocor jika file sheet dilihat/dibagikan:
  - `ADMIN_USERNAME` (default awal saat setup pertama: `admin`)
  - `ADMIN_PASSWORD_HASH` (disimpan sebagai SHA-256 hash dengan salt, default awal saat setup pertama: `sjnet123` yang langsung bisa diganti Admin di menu Pengaturan).

---

## 6. Aturan Validasi & Logika Khusus
1. **Penomoran Kode Unik Otomatis & Anti-Tabrakan (`LockService`):**
   - Format `PKT-YYYYMM-XXX` untuk paket dan `VID-YYYYMM-XXX` untuk video.
   - Backend memindai angka urut tertinggi (`MAX + 1`) pada periode `YYYYMM` berjalan menggunakan `LockService.getScriptLock()`, bukan menghitung jumlah baris.
   - Saat modal tambah data dibuka di Admin, form otomatis menampilkan ID rekomendasi berikutnya dari backend.
2. **Validasi & Ekstraksi URL YouTube:**
   - Backend dan frontend mendukung format link: `https://www.youtube.com/watch?v=ID`, `https://youtu.be/ID`, `https://www.youtube.com/shorts/ID`, `https://www.youtube.com/embed/ID`, atau `https://m.youtube.com/watch?v=ID`.
   - Jika URL tidak valid / ID YouTube 11 karakter tidak ditemukan, sistem menolak simpan dan memunculkan pesan error yang jelas.
3. **Normalisasi Nomor WhatsApp:**
   - Input nomor seperti `0812-3456-7890` atau `+62 812...` otomatis dinormalisasi ke format internasional `6281234567890` agar tautan `wa.me/` selalu valid.
4. **Search, Filter & Pagination Murni di Backend:**
   - Semua pencarian dan filter kategori dieksekusi di `code.gs` dengan parameter `page` & `limit` (default `12` item per batch), disertai tombol *"Muat Lebih Banyak"* di frontend jika `hasMore === true`.
5. **Proteksi Aksi Admin & Anti-Freeze UI:**
   - Setiap fungsi mutasi (`savePaket`, `deletePaket`, `saveVideo`, `deleteVideo`, `saveSettings`, `updateAdminAccount`) wajib memvalidasi `sessionToken` yang aktif di `CacheService`.
   - Semua form memakai `event.preventDefault()`, tombol loading memakai `.withFailureHandler()` untuk mengembalikan state tombol jika gagal, serta seluruh input DOM diekstrak menjadi nilai primitif sebelum dikirim ke `google.script.run`.
6. **Hard-Rule Kualitas Data & Frontend:**
   - Dilarang meng-hardcode data dummy paket/video di `index.html`. Seluruh data wajib datang dari backend (`code.gs` / Google Sheets).

---

## 7. Rencana Antarmuka (UI/UX & Responsivitas HP, iPad, PC)
- **Gaya Desain:** **Clean & Modern Anti-AI**
  - Palet warna: Latar utama `#F8FAFC` (Slate 50), Permukaan kartu `#FFFFFF`, Teks utama `#0F172A` (Slate 900), Teks sekunder `#475569` (Slate 600), Aksen utama `#2563EB` / `#1D4ED8` (Royal ISP Blue), Aksen sukses `#059669` (Emerald), Garis halus `#E2E8F0`.
  - Tipografi bersih (`Plus Jakarta Sans` / `Inter` / system-ui fallback) dengan hierarki jelas.
  - Ikon **SVG inline** minimalis di seluruh navigasi, kartu, dan tombol (tanpa emoji bertebaran).
- **Navigasi Responsif (HP, iPad, PC):**
  - **PC & iPad (≥ 768px):** Top navbar sticky dengan Logo + Nama **SJnet Hub** di kiri, menu pill navigasi (`Paket Internet`, `Edukasi`, `Admin`) di tengah/kanan, dan tombol kecil ikon **Refresh** untuk sinkronisasi manual.
  - **HP (< 768px):** Top header ringkas (Logo + Nama Hub + tombol Refresh) + **Bottom Navigation Bar** tetap di bawah layar untuk perpindahan 1 jempol antara `Paket`, `Edukasi`, dan `Admin`.
- **Komponen Halaman:**
  1. **Page Paket Internet Terkini:**
     - Hero banner ringkas & bersih + kolom pencarian paket.
     - Grid kartu paket responsif (1 kolom HP, 2 kolom iPad, 3 kolom PC), kartu `Terlaris` disorot bingkai aksen biru halus, harga & Mbps menonjol, fitur dalam daftar rapi, dan tombol **Daftar via WhatsApp**.
  2. **Page Edukasi:**
     - Header bagian + kolom pencarian judul/topik + bar chip filter kategori (`Semua`, `Setting WiFi`, `Troubleshooting`, `Info Layanan`, `Tips Jaringan`).
     - Grid kartu video responsif (1 kolom HP, 2 kolom iPad, 3 kolom PC) dengan rasio thumbnail 16:9, tombol play SVG di tengah thumbnail, badge kategori, judul utuh (anti-terpotong paksa), dan deskripsi singkat.
     - **Modal Video Player:** Overlay gelap lembut, player `iframe` YouTube 16:9, judul & deskripsi, tombol **"Buka di YouTube"**, dan tombol tutup `X`.
  3. **Page Login & Dashboard Admin:**
     - Form login bersih di tengah layar (ketika belum login).
     - Setelah login: Kartu metrik **Grid 3 kolom**, tab sub-menu (`Paket Internet`, `Video Edukasi`, `Pengaturan`), tombol `+ Tambah`, daftar/tabel responsif dengan tombol aksi berbasis `data-id` (Edit, Aktif/Nonaktif, Hapus), Modal Form Tambah/Edit (dengan auto-ID dan live thumbnail preview untuk video), serta Modal Konfirmasi Hapus & Toast Notifikasi Kustom.

---

## 8. Kriteria Pengujian (Checklist Verifikasi di Google Apps Script)
- [ ] Menjalankan fungsi `setupDatabase()` di Apps Script Editor berhasil membuat 3 tab sheet (`PaketInternet`, `VideoEdukasi`, `PengaturanHub`) tanpa karakter `_`, mengisi data awal hanya saat sheet kosong, dan menginisialisasi kredensial admin default di `ScriptProperties`.
- [ ] Menjalankan `setupDatabase()` untuk kedua kalinya tidak menghapus atau menimpa data yang sudah ada (*Safe Migration*).
- [ ] Web App dibuka di layar **HP**, **iPad**, dan **PC**: navigasi, kartu paket, kartu video, modal player, dan tabel admin tampil proporsional tanpa overflow horizontal atau teks penting terpotong.
- [ ] Di halaman **Paket Internet**, pencarian bekerja, dan tombol **"Daftar via WhatsApp"** membuka WhatsApp dengan nomor & pesan paket yang benar.
- [ ] Di halaman **Edukasi**, filter kategori & pencarian bekerja; klik kartu video membuka **Modal Video Player** dan video YouTube dapat diputar langsung; menutup modal langsung menghentikan suara video; tombol **"Buka di YouTube"** berfungsi.
- [ ] Di halaman **Admin**, login salah ditolak, login benar (`admin` / `sjnet123`) masuk ke dashboard; tambah/edit/toggle/hapus paket & video tersimpan langsung ke Google Sheets (`SpreadsheetApp.flush()`), ID otomatis bertambah sekuensial (`PKT-...` / `VID-...`), dan halaman publik langsung terbarui saat dibuka kembali.
- [ ] Mengubah Nomor WA, Nama Hub, dan Password Admin di tab **Pengaturan** berhasil disimpan dan langsung berlaku pada login berikutnya / tombol WA.

================================================================================
ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)
================================================================================

### 1. Status Arsitektur & Lingkungan Aktif
- **Status:** Aktif & Live di Google Apps Script + Vercel Wrapper (`https://sjnet.vercel.app`).
- **Target Lingkungan:** Google Apps Script Web App (`HtmlService`) + Google Sheets + Vercel Static Wrapper (`public/index.html`).
- **Repositori GitHub:** `https://github.com/sukasukame/sjnet-hub` (branch `main`).
- **Domain Produksi Vercel:** `https://sjnet.vercel.app` (Proyek Vercel: `sjnet`, tim `masdiibae`).
- **Endpoint Apps Script (`/exec`):** `https://script.google.com/macros/s/AKfycbwQAcGO0b4XgAn6K8awOW8njjCW3BIjp4OjlvH4pP8Y9T5qxmqTu-ZiR5aR0IozXmV1/exec`
- **Folder Projek:** `sjnet-hub/` (`code.gs`, `setup.gs`, `index.html`, `public/index.html`, `vercel.json`, `README.md`).

### 2. Skema Kolom Database Terkini
- **`PaketInternet`:** `[0:IdPaket, 1:NamaPaket, 2:Kecepatan, 3:Harga, 4:Badge, 5:Fitur, 6:Urutan, 7:Status, 8:DiperbaruiPada]`
- **`VideoEdukasi`:** `[0:IdVideo, 1:JudulVideo, 2:Kategori, 3:UrlYoutube, 4:YoutubeId, 5:Deskripsi, 6:Urutan, 7:Status, 8:DiperbaruiPada]`
- **`PengaturanHub`:** `[0:Kunci, 1:Nilai, 2:DiperbaruiPada]`

### 3. Logika Bisnis & Formula Hitung Berlaku
- ID Unik Otomatis: `PKT-YYYYMM-XXX` & `VID-YYYYMM-XXX` (`MAX + 1` per bulan dengan `LockService`).
- Autentikasi Admin: Verifikasi Username & SHA-256 salted Password Hash di `ScriptProperties`; sesi aktif disimpan via `CacheService` dengan token acak.
- Caching Klien: In-memory cache per modul + invalidasi otomatis & Optimistic UI saat mutasi dari dashboard Admin.
- Vercel Wrapper: `public/index.html` merender iframe fullscreen (`100dvh`) menuju `/exec` Google Apps Script dengan `Referrer-Policy: strict-origin-when-cross-origin` dan izin pemutar media YouTube.

### 4. Log Pembaruan Resmi
- `2026-12-06`: Penyusunan PRD awal **SJnet Hub** v1.0.
- `2026-12-06`: Implementasi penuh `setup.gs`, `code.gs`, dan `index.html` (Paket Internet Terkini + WA otomatis, Edukasi YouTube + Modal Player, dan Login & Dashboard Admin lengkap).
- `2026-12-06`: Push repositori ke GitHub (`sukasukame/sjnet-hub`) dan deploy wrapper ke domain Vercel `https://sjnet.vercel.app`.
