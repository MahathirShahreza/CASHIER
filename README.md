# PRIMA HOUSEWARE — Aplikasi Inventory, Barcode Scanner & Kasir POS

Aplikasi serba-bisa untuk toko **PRIMA HOUSEWARE** yang berjalan sebagai **APK Android (dibuild otomatis lewat GitHub Actions -> Releases)**, **Aplikasi Web (GitHub Pages)**, dan **Server Laptop Localhost / WiFi LAN Sync (Express.js)**.

## Login Admin Default
- **Username:** `prima`
- **Password:** `houseware`

## Fitur Utama
1. **Dashboard Kasir & Inventory**: KPI Omzet harian, estimasi laba, total SKU/aset, grafik penjualan 7 hari, pencarian analisis cepat, dan banner stok menipis.
2. **Scan Barcode / QR Kamera HP**: Scan langsung untuk **Analisis Barang** (stok, laba, margin, supplier, rekomendasi restock), **Tambah ke Kasir**, atau **Isi Kode Barang Baru**.
3. **Inventory Lengkap**: Input/edit foto barang (otomatis dikompresi), nama, kode barcode, kategori/tipe, jenis, warna, harga beli & jual, stok, minimum stok, nama supplier, WA supplier, asal ambil barang, filter stok habis/menipis/aman, sortir qty terbanyak ↔ tersedikit, serta **Atur Stok Admin** (Masuk/Keluar/Opname).
4. **Kasir POS & Print Struk**: Keranjang cepat, diskon, metode bayar Tunai/QRIS/Transfer, hitung kembalian, pratinjau struk thermal 80mm, **Print Struk Browser**, dan **Cetak/Share Struk PDF**.
5. **Notifikasi Harian Jam 08:00 & Daftar Belanjaan PDF**: Alarm otomatis tiap jam 08:00 pagi di HP Android untuk daftar barang stok menipis + tombol ekspor **List Belanjaan PDF** (lengkap dengan info supplier & kolom checklist).
6. **Rekap Penjualan Harian & History Transaksi**: Filter periode, rekap harian, cetak ulang struk, pembatalan transaksi (stok kembali otomatis), dan riwayat pergerakan stok.
7. **Penyimpanan Lokal HP + Sync WiFi LAN (Express.js) + Export Lengkap**:
   - Data tersimpan aman di perangkat (**IndexedDB**).
   - Sync 2-arah ke Laptop di jaringan WiFi yang sama via Express.js (`npm start`).
   - Export **PDF**, **Excel `.xlsx`** (5 sheet), **SQL Seed `.sql`** (siap migrasi ke MySQL / PostgreSQL / SQLite / SQL Server), serta **Backup/Restore `.json`**.

Lihat langkah detail push GitHub, download APK, dan menjalankan server laptop di **`PANDUAN_GIT_DAN_INSTALL.md`**.
# CASHIER 
