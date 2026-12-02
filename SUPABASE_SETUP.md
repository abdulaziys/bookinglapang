# V35 ARENA — Supabase & Admin Setup

Website: booking form tersambung ke Supabase. Tarif dihitung database:
- Siang (07.00–16.59 WIB): Rp250.000/jam
- Malam (17.00–22.59 WIB): Rp300.000/jam

## Database
Database project `dvlxseerluercqqqgqmb` sudah dipasang melalui migration. Tabel `public.bookings` memakai RLS; pengunjung hanya dapat membuat booking lewat RPC `create_booking`, bukan membaca tabel booking secara langsung.

## Admin dashboard
Halaman admin ada di `/admin.html`.

1. Di Supabase Dashboard buka **Authentication → Users**.
2. Tambahkan user admin menggunakan email dan password yang akan dipakai login.
3. Buka **SQL Editor**. Ganti email contoh pada query berikut dengan email admin yang baru dibuat, lalu jalankan:

```sql
update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where email = 'admin@contoh.com';
```

4. Logout lalu login kembali di halaman `/admin.html` agar JWT baru memuat role admin.

Jangan memberi role admin dari `user_metadata` atau dari kode browser. Role harus diatur dari dashboard/SQL Editor yang hanya dapat diakses pengelola project.

## Pemulihan booking pelanggan

Jika halaman booking tertutup setelah kode booking dibuat, pelanggan dapat membuka halaman utama lalu memakai bagian **Sudah punya kode booking? Lanjutkan pembayaran**. Masukkan kode booking dan nomor WhatsApp yang sama seperti saat memesan.

- RPC `get_customer_booking` mencocokkan kode booking dan nomor WhatsApp.
- Booking pending yang belum kedaluwarsa dapat membuka kembali panel QRIS dan unggah bukti.
- Booking yang bukti DP-nya sudah dikirim akan diarahkan ke halaman riwayat.
- Booking kedaluwarsa atau dibatalkan tidak dapat melanjutkan pembayaran.
- RPC hanya mengembalikan data yang diperlukan untuk pemulihan; tidak mengembalikan nomor telepon atau lokasi file bukti.

SQL perubahan fungsi tersimpan di `supabase/booking_recovery.sql` dan sudah diterapkan pada project aktif.

## Keamanan
- Frontend menggunakan Supabase publishable key. Key ini memang boleh ada di browser, karena RLS tetap membatasi akses.
- Jangan pernah menaruh service_role / secret key atau database password di file website.
- Fungsi publik `create_booking` adalah endpoint reservasi yang memang dapat dipanggil pengunjung. Fungsi memvalidasi nama, nomor telepon, tanggal, jam, durasi, menghitung tarif server-side, dan mengunci jadwal untuk mencegah double booking. Peringatan advisor tentang SECURITY DEFINER terkait endpoint publik yang disengaja; tetap pantau spam dan tambahkan CAPTCHA/rate limit sebelum traffic besar.
- Booking pending menahan slot selama 15 menit; setelah kedaluwarsa, slot dapat dipesan kembali. Admin perlu mengonfirmasi booking secara manual.
- Website belum terhubung ke payment gateway. Status pembayaran diubah admin secara manual.

## Sebelum website dipublikasikan
- Ganti alamat placeholder V35 ARENA dan Google Maps ke lokasi sebenarnya.
- Konfigurasikan domain/hosting (GitHub Pages belum tentu aktif).
- Uji booking siang, malam, bentrok, dan login admin.
