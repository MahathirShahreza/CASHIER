# Panduan Upload GitHub, Download APK & Sync WiFi Laptop

## 1. Upload ke GitHub & Build APK Otomatis (Tanpa Install Android Studio)

1. Buka [github.com](https://github.com) -> **New repository** -> beri nama misalnya `prima-houseware-pos` -> **jangan** centang "Add a README" -> **Create repository**.
2. Ekstrak file `PRIMA-HOUSEWARE-v1.0.0.zip` ke satu folder (misalnya `C:\proyek\prima-houseware-pos`). Pastikan di dalamnya langsung ada `package.json`, `www`, `server`, `tool`, dan `.github`.
3. Buka PowerShell / Terminal di folder tersebut lalu jalankan:
```bash
git init -b main
git add .
git commit -m "PRIMA HOUSEWARE v1.0.0"
git remote add origin https://github.com/USERNAME-GITHUB-KAMU/prima-houseware-pos.git
git push -u origin main
```
4. Buka repository di browser -> tab **Actions** -> tunggu workflow **Build APK PRIMA HOUSEWARE** sampai hijau (±3-5 menit).
5. Buka tab **Releases** di HP Android -> unduh **`PRIMA-HOUSEWARE.apk`** -> Install.
6. Login Admin menggunakan username **`prima`** dan password **`houseware`**.

## 2. Mengaktifkan Versi Web (GitHub Pages)
1. Di repository GitHub, buka **Settings** -> **Pages**.
2. Pada bagian **Build and deployment -> Source**, pilih **GitHub Actions**.
3. Setiap push ke `main` (atau klik *Run workflow* di tab Actions -> **Deploy Web PRIMA HOUSEWARE**), aplikasi Web otomatis aktif di URL `https://USERNAME-GITHUB-KAMU.github.io/prima-houseware-pos/`.

## 3. Sync Otomatis HP <-> Laptop di WiFi yang Sama (Express.js)
1. Pastikan **Node.js LTS** (https://nodejs.org) sudah terpasang di Laptop.
2. Pastikan HP dan Laptop terhubung ke **WiFi yang sama**.
3. Buka PowerShell / Terminal di folder proyek Laptop, jalankan:
```bash
npm install
npm run bundle-vendor
npm start
```
4. Terminal akan menampilkan alamat, contohnya:
   - Di Laptop: `http://localhost:3000`
   - Untuk HP: `http://192.168.1.15:3000`
5. Jika Windows Firewall muncul, pilih **Allow access (Private networks)**.
6. Di aplikasi **PRIMA HOUSEWARE** di HP -> buka tab **Sync, DB & Pengaturan**:
   - Isi **URL Server Express.js Laptop**: `http://192.168.1.15:3000` (sesuai IP di terminal Laptop).
   - Tekan **Tes Koneksi** -> **Sync Sekarang (2-Arah)**.
   - Centang **Auto-Sync WiFi** agar setiap transaksi kasir atau ubah stok di HP langsung otomatis ter-update ke Laptop!

## 4. Migrasi ke Database (MySQL / PostgreSQL / SQLite / SQL Server)
Kapan saja di masa depan ingin memakai database permanen:
- Buka tab **Sync, DB & Pengaturan** -> tekan **Export SQL Seed (.sql)**.
- File `.sql` berisi `CREATE TABLE` + seluruh `INSERT INTO` untuk `products`, `transactions`, `transaction_items`, dan `stock_logs` siap langsung di-import ke database pilihan Anda.
