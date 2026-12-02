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

## Tampilan benefit member
- Dashboard member menampilkan level aktif, progres ke level berikutnya, dan jumlah poin yang masih dibutuhkan.
- BRONZE: mulai mengumpulkan poin.
- SILVER: akses informasi promo khusus member.
- GOLD: layanan bantuan reservasi prioritas.
- PLATINUM: pengalaman VIP dan layanan member prioritas.
- Deskripsi benefit ditampilkan sebagai informasi program. Diskon atau potongan harga belum otomatis diterapkan ke harga booking; ketentuan finansial perlu disetujui pemilik terlebih dahulu.

## Manajemen member oleh admin

Di halaman `admin.html` tersedia panel Manajemen Member:
- Daftar hingga 500 member, kode member, kontak, tanggal bergabung, jumlah booking, poin, dan level.
- Pencarian nama, kode member, dan nomor WhatsApp.
- Admin dapat menambah/mengurangi poin dengan alasan. Level tidak dapat dipilih manual karena dihitung otomatis dari total poin.
- Poin tidak dapat dibuat negatif dan perubahan maksimal 100.000 poin per transaksi.
- Setiap perubahan poin tersimpan di `private.member_point_transactions` bersama admin, alasan, delta, dan saldo setelah perubahan.
- Operasi administratif memakai RPC yang memeriksa `app_metadata.role = 'admin'`. Fungsi SECURITY DEFINER berada di schema `private`; wrapper publik berjalan sebagai SECURITY INVOKER. Role anon tidak diberi hak eksekusi.

## Program loyalitas otomatis

Aturan yang aktif:
- Booking tamu tanpa akun tetap dapat dipesan, tetapi tidak mengumpulkan poin.
- Member mendapat **2 poin untuk setiap Rp10.000** nilai booking yang sudah lunas.
- Poin hanya diberikan ketika `bookings.status = confirmed` dan `bookings.payment_status = paid`. Status `dp_paid` (baru membayar DP) tidak menghasilkan poin.
- Perhitungan menggunakan nilai `total_price` booking lunas dan dibulatkan ke bawah per kelipatan Rp10.000. Contoh: Rp250.000 = 50 poin; Rp255.000 = 50 poin.
- Pemberian poin dijalankan oleh trigger database, bukan browser. Ledger memiliki indeks unik per booking sehingga konfirmasi berulang tidak menggandakan poin.
- Level dihitung ulang otomatis setiap kali poin otomatis atau penyesuaian admin berubah:
  - BRONZE: 0–499 poin
  - SILVER: 500–1.499 poin
  - GOLD: 1.500–2.999 poin
  - PLATINUM: 3.000 poin atau lebih
- Penyesuaian poin manual oleh admin tetap tersedia dan tercatat dalam ledger. Admin tidak lagi dapat memilih level secara manual.
- Booking yang sudah lunas sebelum fitur ini dipasang tidak mendapat poin secara retroaktif.

Konfigurasi program tersimpan di `private.member_loyalty_settings` dan tidak dapat diakses langsung oleh browser. Untuk mengubah rate atau ambang level, ubah konfigurasi melalui migrasi SQL yang diaudit.

\n## Riwayat poin member\n\n- Dashboard menampilkan hingga 100 transaksi poin terbaru, termasuk poin dari booking lunas dan penyesuaian admin.\n- RPC `get_my_member_point_history()` hanya mengambil transaksi dengan `member_id = auth.uid()`; member tidak dapat mengirim ID member lain.\n- Ledger tetap berada di schema private. Fungsi internal memeriksa sesi login; wrapper publik berjalan sebagai SECURITY INVOKER dan hanya dapat dieksekusi role authenticated. Role anon tidak diberi hak eksekusi.\n- Setiap baris menampilkan perubahan poin, alasan, waktu transaksi, dan saldo setelah transaksi.\n
\n## Sistem pengajuan penukaran poin\n\n- Member dapat mengajukan jumlah poin (1–100.000) dan menuliskan benefit/hadiah yang diminta (5–160 karakter). Ini adalah permintaan untuk ditinjau, bukan katalog hadiah yang dijanjikan.\n- Poin belum dipotong saat pengajuan. Poin yang sedang menunggu persetujuan ikut dihitung sebagai saldo yang telah dipesan agar member tidak mengajukan melebihi saldo yang tersedia.\n- Admin dapat menyetujui atau menolak. Persetujuan mengurangi poin, menghitung ulang level, dan menulis transaksi `redemption` pada ledger. Penolakan tidak mengubah saldo.\n- Setiap pengajuan hanya dapat diproses sekali. Database mengunci baris pengajuan dan profil saat keputusan dibuat.\n- Data permintaan disimpan di schema `private`; member hanya dapat membaca permintaannya sendiri melalui RPC. Daftar dan keputusan admin memeriksa `app_metadata.role = 'admin'`.\n- Belum ada diskon otomatis, voucher bernilai uang, atau hadiah tetap yang aktif. Ketentuan benefit harus diputuskan pemilik V35 ARENA.\n