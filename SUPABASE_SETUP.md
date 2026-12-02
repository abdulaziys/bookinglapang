# V35 ARENA — Database & Admin Setup

Website V35 ARENA saat ini sudah memiliki halaman publik. Tahap ini menyiapkan database Supabase agar booking tersimpan online dan jadwal bentrok ditolak oleh database.

## 1. Buat project Supabase
1. Buka https://supabase.com/ lalu buat akun / login.
2. Buat project baru bernama `v35-arena`.
3. Simpan password database dengan aman.
4. Masuk ke **SQL Editor**.

## 2. Pasang database
1. Buka file `supabase/schema.sql` di repository ini.
2. Salin seluruh isinya ke SQL Editor.
3. Klik **Run**.
4. Pastikan tabel `public.bookings` berhasil dibuat.

## 3. Informasi yang dibutuhkan untuk menghubungkan website
Buka **Project Settings → API** dan siapkan:
- Project URL
- anon / publishable key

Kirim kedua nilai tersebut di chat agar saya bisa menghubungkan form booking dan membuat halaman admin. Jangan pernah kirim **service_role key**, password database, atau secret key.

## 4. Fitur yang disiapkan
- Data booking online: nama, nomor WhatsApp, tanggal, jam, durasi, harga, status pembayaran.
- Booking awal berstatus `pending` dan memiliki masa tahan 15 menit.
- Database menolak jadwal yang bertabrakan, termasuk ketika dua orang mengirim booking pada waktu bersamaan.
- Status booking: pending, confirmed, rejected, cancelled.
- Status pembayaran: unpaid, dp_paid, paid, refunded.
- Akses baca/ubah data booking dibatasi untuk akun admin.

## 5. Catatan penting
- Form publik belum tersambung ke database sampai Project URL dan anon key dipasang pada website.
- Pembayaran DP belum memproses uang secara otomatis. Admin perlu mengonfirmasi pembayaran.
- Untuk mengizinkan akun admin, akun tersebut perlu diberi nilai `app_metadata.role = admin` melalui mekanisme aman Supabase Admin (bukan dari browser).
- Tarif dan alamat di website masih contoh. Ganti sebelum website dipublikasikan.
