# V35 ARENA — Booking Development Roadmap

Fokus pengembangan: meningkatkan keandalan proses booking secara bertahap tanpa merusak alur pembayaran DP, admin, dan riwayat booking yang sudah berjalan.

## Tahap 1 — Stabilitas pemilihan jadwal (mulai dikerjakan)

- [x] Tambahkan tombol untuk memuat ulang ketersediaan slot.
- [x] Abaikan respons permintaan jadwal yang sudah kedaluwarsa ketika pelanggan mengganti tanggal dengan cepat.
- [x] Nonaktifkan tombol booking saat ketersediaan sedang dimuat.
- [x] Cegah pengiriman form ketika data jadwal belum berhasil dimuat.
- [x] Pertahankan pilihan jam ketika jadwal diperbarui, selama slot masih tersedia.
- [x] Tampilkan ringkasan jam, durasi, tarif, dan total pada estimasi.
- [ ] Uji langsung di perangkat mobile dan dua sesi pelanggan bersamaan.

Catatan: database tidak diubah pada tahap ini. Pemeriksaan bentrok di server melalui RPC `create_booking` tetap menjadi pemeriksaan final.

## Tahap 2 — Kalender ketersediaan

- [x] Kalender tanggal bulanan dengan navigasi bulan.
- [x] Indikator tanggal tersedia, penuh, dipilih, dan di luar rentang booking.
- [x] Sinkronisasi kalender dengan kolom tanggal native; saat tanggal dari date picker berpindah bulan, kalender ikut berpindah.
- [x] Status aksesibel untuk tanggal dan jam yang dipilih (aria-pressed).
- [x] Tetap gunakan RPC get_booking_calendar yang hanya mengembalikan jumlah slot tersedia, tanpa data pribadi pelanggan.
- [ ] Uji langsung kalender dan date picker di Android serta desktop setelah GitHub Pages selesai deploy.

## Tahap 3 — Pengelolaan blokir jadwal oleh admin

- Admin dapat menutup slot untuk perawatan, acara, atau kebutuhan operasional.
- Slot blokir tidak dapat dipesan pelanggan.
- Catat alasan dan siapa yang membuat blokir.
- Rancang tabel dan kebijakan RLS sebelum implementasi database.

## Tahap 4 — Kalender operasional admin

- [x] Kalender bulanan khusus admin untuk rentang operasional 90 hari.
- [x] Tandai tanggal yang memiliki booking dan/atau jadwal ditutup.
- [x] Pilih tanggal untuk melihat rincian jam, kode booking, nama pelanggan, status, dan pembayaran.
- [x] Muat data kalender melalui sesi admin; tidak menambah akses publik ke tabel booking.
- [ ] Uji langsung dengan akun admin di Android dan desktop setelah GitHub Pages selesai deploy.

## Tahap 5 — Pemulihan proses booking pelanggan

- [x] Form pemulihan booking menggunakan kode booking dan nomor WhatsApp.
- [x] RPC mengembalikan ID booking hanya setelah kedua kredensial cocok.
- [x] Booking pending yang belum kedaluwarsa dapat melanjutkan pembayaran dan unggah bukti.
- [x] Booking yang sudah mengirim bukti diarahkan ke status/struk, bukan mengirim ulang bukti.
- [x] Booking kedaluwarsa, dibatalkan, atau ditolak tidak dapat melanjutkan pembayaran.
- [x] Tidak menyimpan nomor telepon, ID booking, atau bukti pembayaran di localStorage/sessionStorage.
- [ ] Uji langsung dengan booking percobaan di Android, termasuk reload halaman sebelum upload bukti.

## Tahap 6 — Pengujian sebelum peluncuran

- Booking siang dan malam, durasi 1–3 jam.
- Batas jam operasional 07.00–23.00 WIB.
- Dua pelanggan memilih slot yang sama.
- Booking pending kedaluwarsa dan slot tersedia kembali.
- Koneksi terputus ketika jadwal sedang dimuat.
- Tampilan Android/mobile dan desktop.
- Pembayaran DP, unggah bukti, persetujuan admin, serta halaman riwayat.

## Prinsip keamanan

- Jangan memberikan akses SELECT publik ke tabel `bookings`.
- Jangan membuka bucket bukti pembayaran ke publik.
- Jangan menaruh service-role/secret key di frontend.
- Validasi slot dan harga tetap dilakukan di database, bukan hanya JavaScript.
- Setiap perubahan skema harus disertai RLS/policy dan pengujian.


## Tahap 3 — Pengelolaan blokir jadwal
- [x] Admin dapat menutup tanggal dan rentang jam dengan alasan.
- [x] Admin dapat membuka kembali jadwal yang ditutup.
- [x] Slot tertutup tampil sebagai DITUTUP pada pemilih jadwal publik.
- [x] Trigger database menolak booking yang bertabrakan dengan jadwal blokir.
- [x] Admin tidak dapat menutup rentang yang sudah memiliki booking aktif.
- [ ] Uji alur blokir melalui akun admin pada perangkat Android dan verifikasi deployment.


## Tahap 7 — Penyempurnaan kalender pelanggan (implementasi lanjutan)

- [x] Sinkronkan bulan kalender visual ketika pelanggan memilih tanggal melalui date picker bawaan perangkat.
- [x] Tambahkan status pilihan aksesibel pada tombol tanggal dan slot jam.
- [ ] Uji navigasi bulan, batas 90 hari, pergantian tanggal cepat, dan pemilihan jam berdurasi 1–3 jam pada Android.


## Tahap 8 — Keamanan dan ketahanan unggah bukti pembayaran

- [x] Cegah submit ganda pada form unggah bukti pembayaran dengan pengunci proses.
- [x] Tombol unggah dinonaktifkan selama proses dan dipulihkan jika terjadi kegagalan.
- [x] Bangun tampilan sukses menggunakan DOM dan `textContent`, bukan menyisipkan pesan server melalui `innerHTML`.
- [x] Tangani respons server yang bukan JSON dengan pesan yang aman.
- [ ] Uji langsung: unggah berhasil, file tidak valid, respons 409 (booking tidak lagi memenuhi syarat), koneksi terputus, dan cek status melalui halaman riwayat sebelum mencoba ulang.

Catatan: pengamanan frontend ini melengkapi validasi dan update bersyarat pada Edge Function. Database tetap menjadi sumber kebenaran status booking; jangan menganggap unggah berhasil jika server belum memberi respons sukses.
