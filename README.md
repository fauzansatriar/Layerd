<img src="./atelier-icon.jpeg" alt="Ikon Atelier" width="144">

# Atelier — Virtual Try-On Studio

Atelier adalah studio simulasi busana berbasis web. Susun foto wajah dan referensi pakaian untuk menghasilkan satu tampilan lookbook vertikal dengan latar putih dan pencahayaan studio.

## Fitur utama

- **Enam jenis referensi.** Tambahkan foto wajah, atasan, outer, celana atau rok, sepatu, dan aksesori kepala.
- **Detail visual.** Alur generasi diarahkan untuk mempertahankan kemiripan wajah, karakter rambut alami, skala motif kain, dan siluet busana. Hasil dapat berbeda menurut foto dan model yang digunakan.
- **Format lookbook.** Pratinjau vertikal menampilkan pose berdiri dengan latar putih polos.
- **Studio responsif.** Gunakan tampilan berdampingan di desktop atau alur bertahap di ponsel.
- **Pratinjau dan unduh.** Lihat foto referensi di browser sebelum memprosesnya, lalu unduh hasil dari studio.

## Pemrosesan foto

Pratinjau referensi dibuat di browser. Saat memilih **Buat Foto**, masukkan kunci API dari proyek Google AI Studio yang memiliki akses ke model Gemini 3.1 Flash Image. Atelier mengirim referensi ke Gemini untuk membuat satu foto lookbook utama. Jika generasi utama gagal, Atelier dapat memakai IDM-VTON di Hugging Face dengan referensi wajah dan satu pakaian. Kunci Gemini hanya berada di memori tab dan dihapus saat studio direset atau halaman dimuat ulang. Pemrosesan Gemini menggunakan kuota proyek Google dan dapat dikenai biaya.

Untuk membangun ulang `atelier.css` setelah mengubah kelas CSS di `index.html`, buat file input berisi `@tailwind base;`, `@tailwind components;`, dan `@tailwind utilities;`, lalu jalankan `npx tailwindcss@3.4.19 -c tailwind.config.cjs --content index.html -i <input.css> -o atelier.css --minify`.
