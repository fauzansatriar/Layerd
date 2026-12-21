# Atelier · Impor referensi Pinterest

## Tujuan

Pengguna Atelier bisa menyambungkan akun Pinterest, membuka papan miliknya, lalu memilih gambar Pin untuk mengisi kategori referensi Atelier. Satu Pin mengisi satu slot yang dipilih. Alur unggah gambar yang sudah tersedia tetap bisa digunakan.

## Alur

1. Pengguna memilih Sambungkan Pinterest dan memberi izin baca.
2. Atelier menampilkan papan yang tersedia untuk akun itu. Pengguna memilih papan untuk melihat Pin gambar.
3. Pengguna memilih Pin dan kategori tujuan. Jika slot sudah terisi, Atelier meminta konfirmasi sebelum menggantinya.
4. Gambar masuk ke alur referensi Atelier. Pengguna bisa memutuskan sambungan dari Atelier.

## Batas teknis dan keamanan

- Gunakan Pinterest API v5 dengan izin boards:read dan pins:read. Versi pertama mendukung papan publik akun yang terhubung dan Pin gambar.
- Atelier berjalan di Vercel. Fungsi server memproses callback OAuth dan menyimpan Client Secret di pengaturan server. Token akses tidak dikirim ke JavaScript halaman.
- Tolak callback dengan state yang tidak cocok, gunakan sesi singkat melalui cookie Secure dan HttpOnly, dan jangan cache respons yang memuat papan atau Pin.
- Validasi pengenal papan, batasi pengambilan gambar ke host media Pinterest dengan batas ukuran dan waktu, dan tampilkan judul sebagai teks. Hindari menyimpan data Pinterest di server secara permanen.
- Atelier memasukkan gambar ke slot referensi saat dipilih. Pengiriman gambar ke layanan generasi mengikuti aksi Generate yang sudah ada.

## Penerimaan

- Login yang diterima menampilkan papan akun yang benar. Batal masuk, sesi kedaluwarsa, papan kosong, dan kegagalan API mendapat pesan yang jelas.
- Daftar papan dan Pin mendukung halaman lanjutan. Pin gambar dapat masuk ke kategori pilihan dan preview muncul.
- Akses API tanpa sesi ditolak. Callback dengan state yang salah ditolak. Putus sambungan mengakhiri sesi Atelier.
- Uji alur dengan akun Pinterest berwenang di Vercel, lalu uji unggah gambar biasa, tampilan desktop dan ponsel, navigasi keyboard, serta konsol.
