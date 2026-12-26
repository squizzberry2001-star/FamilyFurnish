# FamilyFurnish Studio

Platform web pribadi berbasis **Next.js (Vercel)** + **Cloudflare D1** + **Excel (.xlsx)** + **AI 3D Furniture Studio** untuk mengelola data keuangan, pengajuan penawaran, perencanaan produksi (RAB), dan kalkulator mebel custom.

## Fitur Utama

1. **Dashboard Eksekutif & Arus Kas**
   - Pantau Nilai Kontrak Deal, Kas Masuk, Saldo Kas Bersih, Sisa Piutang, Estimasi Margin, grafik Arus Kas 6 bulan terakhir, alokasi biaya produksi, dan jadwal target instalasi.
2. **Kalkulator Mebel Custom + AI 3D Studio (`/kalkulator`)**
   - Hitung otomatis ukuran custom (`P × T × D cm`), mode meter lari (`m'`), meter persegi (`m²`), atau unit.
   - Hitung otomatis **Estimasi Lembar Multipleks (122×244cm)** & **Lembar HPL**, HPP modal, harga jual customer, dan target margin.
   - **Interactive 3D Parametric Studio**: Putar 360° real-time dengan mouse/touch, ubah pencahayaan studio/warm/evening LED, tampilkan dimensi `cm`, dan ekspor PNG HD.
   - **Generative AI 3D Photorealistic Render**: Mengubah ukuran custom, material, warna, jumlah pintu/laci, dan gaya interior menjadi foto 3D arsitektur fotorealistis via **Google Gemini Image API** (lengkap dengan AI Analisis Ergonomi & Efisiensi Potong Bahan).
   - Multi-item keranjang penawaran & tombol salin estimasi WhatsApp.
3. **Pengajuan, Perencanaan & Cetak Penawaran PDF (`/pengajuan`)**
   - Alur status lengkap (`Draft` → `Diajukan` → `Negosiasi` → `Disetujui` → `Produksi` → `Finishing` → `Instalasi` → `Selesai`).
   - Checklist tahapan produksi interaktif, perbandingan **RAB vs Realisasi Biaya**, jadwal termin DP/Termin 2/Pelunasan, galeri render 3D lampiran, dan **Cetak / Simpan PDF Penawaran A4**.
4. **Manajemen Keuangan & Buku Kas (`/keuangan`)**
   - Pencatatan Pemasukan (DP, Termin, Pelunasan) dan Pengeluaran (Bahan Baku, HPL, Upah Tukang, Operasional) terhubung langsung ke setiap proyek.
5. **Pusat Tarik & Import Data Excel (`/excel`)**
   - Export **Laporan Lengkap Multi-Sheet (.xlsx)** berformat rapi dengan rumus `SUM` aktif (Ringkasan Keuangan, Transaksi, Pengajuan & Proyek, Detail Item & RAB, Master Harga Bahan), filter tanggal, export per proyek, serta **Import Transaksi dari Excel (.xlsx)**.

---

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Tanpa konfigurasi tambahan, aplikasi otomatis memakai **SQLite lokal** (`.data/familyfurnish.sqlite`) lengkap dengan data contoh agar dapat langsung dicoba.

---

## Deploy ke Vercel + Database Cloudflare D1

### 1. Buat Database Cloudflare D1
1. Masuk ke [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **D1 SQL Database**.
2. Klik **Create** dan beri nama `familyfurnish-db`.
3. Catat **Account ID** dan **Database ID**.
4. Buat **API Token** di **My Profile → API Tokens → Create Token → Custom Token** dengan izin:
   - `Account` → `D1` → `Edit`

*(Opsional)* Anda juga dapat menjalankan skema manual via Wrangler CLI:
```bash
npx wrangler d1 execute familyfurnish-db --remote --file=./cloudflare/schema.sql
```
*(Namun aplikasi juga otomatis membuat seluruh tabel D1 saat pertama kali diakses.)*

### 2. Deploy di Vercel (Database Cloudflare D1 + AI 3D FLUX.1 Otomatis Aktif!)
1. Hubungkan repositori GitHub `FamilyFurnish` ke [Vercel](https://vercel.com/).
2. Tambahkan **Environment Variables** berikut di **Project Settings → Environment Variables**:

| Variabel | Wajib | Keterangan |
|---|---|---|
| `CLOUDFLARE_D1_WORKER_URL` | Ya (Direkomendasikan) | URL Worker Edge Gateway (`https://familyfurnish-d1-proxy.domainsquizzberry.workers.dev`) — langsung mengaktifkan **Cloudflare D1** + **Cloudflare Workers AI (FLUX.1 Schnell 12B)**! |
| `CLOUDFLARE_WORKER_SECRET` | Ya (Direkomendasikan) | Token rahasia Worker (tersimpan di `.env.local` Anda) |
| `GEMINI_API_KEY` | Opsional | Kunci Google AI Studio jika ingin memakai Google Gemini Image sebagai mesin AI utama |
| `APP_PASSWORD` | Opsional | Kata sandi pribadi untuk mengunci akses dashboard produksi |
| `APP_SESSION_SECRET` | Opsional | String acak ≥ 32 karakter untuk session cookie |

*(Alternatif: Anda juga dapat memakai `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_DATABASE_ID`, dan `CLOUDFLARE_API_TOKEN` untuk mode Cloudflare REST API langsung.)*

3. Klik **Deploy** — selesai!
