# V35 ARENA — Sistem Member

## Mode booking
- Booking tamu tetap berjalan tanpa akun.
- Member yang login akan mengisi nama dan nomor WhatsApp booking secara otomatis.
- RPC `create_booking` menghubungkan booking baru ke `member_profiles.id` melalui `auth.uid()`.
- Booking lama tetap memiliki `member_id = NULL` dan tidak diubah.

## Database
- `member_profiles`: profil, kode member, poin, dan level.
- Trigger `on_auth_user_created_member_profile`: membuat profil setelah pendaftaran Auth dengan metadata nama dan telepon yang valid.
- `bookings.member_id`: relasi opsional ke profil member.
- `get_my_member_bookings()`: hanya dapat dipanggil user terautentikasi dan hanya mengembalikan booking milik user tersebut.
- RLS profil membatasi baca/edit profil ke pemilik akun. Kolom poin, level, dan kode member tidak dapat diubah melalui update profil biasa.

## Halaman
- `member.html`: daftar, login, reset password, dashboard, profil, riwayat booking.
- `member.js`: alur Supabase Auth dan data member.
- `member.css`: tampilan halaman member.

## Konfigurasi Auth yang perlu diperiksa
Di Supabase Dashboard → Authentication → URL Configuration, tambahkan URL berikut ke Redirect URLs:
`https://abdulaziys.github.io/bookinglapang/member.html`

Pastikan Email provider aktif. Jika konfirmasi email aktif, member harus membuka tautan verifikasi sebelum login.

## Tahap berikutnya
1. Halaman admin untuk daftar dan detail member.
2. Aturan pemberian poin hanya setelah pembayaran booking diverifikasi.
3. Level Bronze/Silver/Gold/Platinum dan benefit yang ditetapkan admin.
4. Pengujian penuh daftar → verifikasi email → login → booking member → riwayat.

## Manajemen member oleh admin

Di halaman `admin.html` tersedia panel Manajemen Member:
- Daftar hingga 500 member, kode member, kontak, tanggal bergabung, jumlah booking, poin, dan level.
- Pencarian nama, kode member, dan nomor WhatsApp.
- Admin dapat menambah/mengurangi poin dengan alasan, atau mengubah level Bronze/Silver/Gold/Platinum.
- Poin tidak dapat dibuat negatif dan perubahan maksimal 100.000 poin per transaksi.
- Setiap perubahan poin tersimpan di `private.member_point_transactions` bersama admin, alasan, delta, dan saldo setelah perubahan.
- Operasi administratif memakai RPC yang memeriksa `app_metadata.role = 'admin'`. Fungsi SECURITY DEFINER berada di schema `private`; wrapper publik berjalan sebagai SECURITY INVOKER. Role anon tidak diberi hak eksekusi.

**Catatan:** poin belum diberikan otomatis setelah booking lunas. Admin saat ini mengelola poin secara manual sampai aturan loyalitas disepakati.
