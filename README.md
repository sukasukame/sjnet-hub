# SJnet Hub

Portal klien RT RW Net berbasis **Google Apps Script + Google Sheets** yang dibungkus dengan **Vercel** untuk akses cepat di HP, iPad, dan PC.

## Fitur Utama
- **Paket Internet Terkini:** Katalog paket, pencarian instan, dan tombol **Daftar via WhatsApp** otomatis ke Owner.
- **Edukasi Jaringan:** Daftar video YouTube dengan filter kategori dan **Modal Video Player** langsung di dalam aplikasi.
- **Dashboard Admin:** Login Username & Password untuk menambah/mengedit/menonaktifkan/menghapus paket internet, video edukasi, serta mengatur profil Hub & nomor WhatsApp Owner.

## Struktur Berkas
- `code.gs` — Backend Google Apps Script (`doGet`, autentikasi, CRUD Google Sheets, search/pagination).
- `setup.gs` — Inisialisasi & *Safe Migration* tab Google Sheets (`PaketInternet`, `VideoEdukasi`, `PengaturanHub`).
- `index.html` — Antarmuka aplikasi utama di Google Apps Script.
- `public/index.html` & `vercel.json` — Wrapper fullscreen responsif untuk hosting domain Vercel.
- `prd.md` — Spesifikasi produk & master context sistem.
