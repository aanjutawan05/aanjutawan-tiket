# Aanjutawan Tiket

Website untuk melihat film yang sedang tayang di CGV Indonesia, jadwalnya per kota/bioskop,
sisa kursi per jam tayang, dan harga normal per tiket untuk tiap jenis studio
(Regular, Gold Class, Velvet, Satin, 4DX, ScreenX, Starium, dll.).

Data diambil langsung dari halaman publik www.cgv.id (bukan data contoh) dan di-cache sebentar:
- daftar film: 30 menit
- jadwal, sisa kursi, harga: 5 menit
- daftar bioskop per kota: 6 jam

## Jualan tiket: diskon & WhatsApp
Semua pengaturan toko ada di bagian atas `<script>` di `public/index.html`:

```
const ADMIN_WA = '6285159809665';   // nomor admin (format 62...)
const DISKON = 0.30;                // 30%
const STUDIO_DISKON = ['REGULAR'];  // studio yang dapat diskon
```

Rumus: total = harga normal x jumlah tiket - diskon.
Contoh Padang, Rp41.000 x 2 = Rp82.000 - 30% = Rp57.400.
Studio selain Regular memakai harga normal.

Pelanggan klik jam tayang, pilih jumlah tiket dan kursi, lalu tombol "Pesan via WhatsApp"
membuka WhatsApp ke admin dengan pesan berisi Nama film, Tgl nonton, Jam tayang, Kota, Kursi,
ditambah bioskop, studio, jumlah tiket, dan total harga. Ada juga halaman Kalkulator untuk
menghitung dan memesan secara manual.

Animasi 3D di halaman depan memakai three.js (disertakan di `public/vendor`, lisensi MIT).

## Cara menjalankan

Butuh Node.js 18 atau lebih baru. Tidak ada dependency yang perlu di-install.

```
cd aanjutawan-tiket
node server.js
```

Lalu buka http://localhost:3000

Port bisa diganti: `PORT=8080 node server.js`

## Fitur
- **Film**: tab *Sedang Tayang* / *Segera Tayang*, pencarian judul.
- **Detail film**: pilih tanggal, tabel harga per jenis studio di kota terpilih (min–maks),
  filter per studio, daftar bioskop beserta jam tayang dan sisa kursi.
- **Klik jam tayang**: jumlah kursi kosong/terisi, persentase keterisian, harga per tiket,
  dan tombol ke cgv.id untuk memilih kursi dan membeli.
- **Bioskop**: daftar bioskop per kota, jadwal semua film di satu bioskop, ringkasan harga,
  dan papan harga resmi tiap jenis studio dari CGV.

## Batasan
- Denah kursi per nomor (A1, B5, ...) di CGV hanya terbuka setelah login, jadi di sini
  yang ditampilkan adalah jumlah kursi kosong/total, bukan denah per nomor.
- Harga adalah harga normal yang tercantum di jadwal CGV (sebelum promo/diskon).
  Harga berbeda per hari (weekday/weekend), jadi selalu sesuai tanggal yang dipilih.
- Daftar kota ada di `cities.json` (diambil dari CGV pada 30 Nov 2026). Jika CGV membuka kota baru,
  tambahkan id dan nama kotanya di file itu.
- Situs ini membaca HTML cgv.id. Jika CGV mengubah tampilan situsnya, parser di `server.js`
  (fungsi `findKey`) mungkin perlu disesuaikan.
- Server sengaja memberi jeda antar request ke cgv.id dan memakai cache agar tidak membebani situs CGV.
  Gunakan untuk keperluan pribadi; tidak berafiliasi dengan CGV.

## Struktur
- `server.js` — server HTTP + pengambil & pengurai data cgv.id + API JSON
- `public/index.html` — tampilan (HTML/CSS/JS biasa, tanpa framework)
- `cities.json` — daftar kota CGV

### API
- `GET /api/cities`
- `GET /api/movies`
- `GET /api/cinemas?city=000`
- `GET /api/movie/:id?date=YYYY-MM-DD&city=000`
- `GET /api/cinema/:id?date=YYYY-MM-DD`
