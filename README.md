<img src="./layer-d.svg" alt="Layer’d" width="144">

# Layer’d — Virtual Try-On Studio

Layer’d adalah studio simulasi busana berbasis web. Susun foto wajah dan referensi pakaian untuk menghasilkan satu tampilan lookbook vertikal dengan latar putih dan pencahayaan studio.

## Fitur utama

- **Enam jenis referensi.** Tambahkan foto wajah, atasan, outer, celana atau rok, sepatu, dan aksesori kepala.
- **Detail visual.** Alur generasi diarahkan untuk mempertahankan kemiripan wajah, karakter rambut alami, skala motif kain, dan siluet busana. Hasil dapat berbeda menurut foto dan model yang digunakan.
- **Format lookbook.** Pratinjau vertikal menampilkan pose berdiri dengan latar putih polos.
- **Studio responsif.** Gunakan tampilan berdampingan di desktop atau alur bertahap di ponsel.
- **Pratinjau dan unduh.** Lihat foto referensi di browser sebelum memprosesnya, lalu unduh hasil dari studio.

## Pemrosesan foto

Pratinjau referensi dibuat di browser. Saat memilih **Buat Foto**, pengguna memasukkan ID proyek Google Cloud yang mengaktifkan Gemini API, masuk ke Google, dan memberikan izin akses. Layer?d menggunakan token sementara di memori tab dan mengirim foto langsung ke Gemini 3.1 Flash Image. Kuota dan billing mengikuti proyek yang dipilih.

Untuk mengaktifkan login, set `GOOGLE_GEMINI_OAUTH_CLIENT_ID` di Vercel ke Client ID OAuth tipe Web application. Izinkan origin produksi di konfigurasi klien. Akun pengguna memerlukan izin `serviceusage.services.use` pada proyek yang dipilih dan akses ke model gambar Gemini.

Untuk membangun ulang `atelier.css` setelah mengubah kelas CSS di `index.html`, buat file input berisi `@tailwind base;`, `@tailwind components;`, dan `@tailwind utilities;`, lalu jalankan `npx tailwindcss@3.4.19 -c tailwind.config.cjs --content index.html -i <input.css> -o atelier.css --minify`.
