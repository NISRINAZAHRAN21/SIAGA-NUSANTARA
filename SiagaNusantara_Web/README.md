# Siaga Nusantara — Website Bencana & Mitigasi

Website responsif untuk proyek tugas akhir. Dibuat menggunakan HTML, CSS, JavaScript, dan server Node.js tanpa framework atau API key berbayar.

## Identitas warna

- Hijau tua: `#335749`
- Merah bunga: `#C9432D`
- Abu kabut: `#D6D0C4`
- Cokelat kayu: `#4B4038`

## Fitur

- Dashboard gempa terbaru dari BMKG.
- Daftar gempa M5+ dan gempa dirasakan.
- Cuaca dan prakiraan 3 hari berdasarkan koordinat melalui Open-Meteo.
- Feed peringatan dini cuaca BMKG (RSS/CAP).
- Lokasi GPS browser dan koordinat awal Jakarta.
- Notifikasi browser untuk gempa M5+ dalam radius 150 km (maksimal usia data 60 menit) dan peringatan cuaca yang cocok dengan teks provinsi yang diisi pengguna.
- Riwayat contoh gempa besar Indonesia.
- Panduan mitigasi gempa, banjir, tsunami, erupsi, longsor, dan cuaca ekstrem.
- Checklist tas siaga yang disimpan di browser.
- Penjelasan Siaga 1–4 untuk konteks banjir dan Level I–IV untuk gunung api.
- Tombol kontak darurat: 112, 113, 115, 119, 110, 117, serta kontak Damkar DKI Jakarta.

## Cara menjalankan di Windows

1. Instal Node.js versi 18.18 atau lebih baru.
2. Ekstrak ZIP.
3. Buka folder `SiagaNusantara_Web`.
4. Klik address bar File Explorer, ketik `cmd`, lalu tekan Enter.
5. Jalankan:

   ```bash
   npm start
   ```

6. Buka browser dan akses `http://localhost:3000`.

Tidak perlu `npm install` karena proyek ini memakai modul bawaan Node.js.

## Cara menjalankan di macOS / Linux

1. Instal Node.js versi 18.18 atau lebih baru.
2. Buka Terminal di folder proyek.
3. Jalankan:

   ```bash
   npm start
   ```

4. Buka `http://localhost:3000`.

## Cara menggunakan

1. Klik **Gunakan GPS** untuk mengambil koordinat perangkat. GPS memerlukan izin browser dan halaman localhost atau HTTPS.
2. Jika GPS tidak digunakan, situs memakai Jakarta sebagai lokasi contoh. Label lokasi contoh ditampilkan supaya tidak disalahartikan sebagai posisi pengguna.
3. Klik **Aktifkan notifikasi** dan izinkan notifikasi browser.
4. Isi provinsi pada kolom filter peringatan cuaca, misalnya `DKI Jakarta` atau `Jawa Barat`.
5. Klik **Perbarui data** untuk meminta data terbaru.
6. Checklist tas siaga akan tersimpan di browser yang sama.

## Sumber data

- BMKG — gempa: https://data.bmkg.go.id/gempabumi/
- BMKG — peringatan dini cuaca: https://data.bmkg.go.id/peringatan-dini-cuaca/
- Open-Meteo — prakiraan model cuaca: https://open-meteo.com/en/docs
- BNPB: https://www.bnpb.go.id/
- MAGMA Indonesia: https://magma.esdm.go.id/
- Basarnas: https://www.basarnas.go.id/

Atribusi BMKG ditampilkan di halaman karena BMKG mewajibkan pemanfaat data terbuka mencantumkan BMKG sebagai sumber.

## Batasan penting

- Cuaca Open-Meteo adalah hasil model cuaca, bukan pembacaan sensor langsung di perangkat.
- Data gempa BMKG diperbarui ketika ada peristiwa dan hanya menunjukkan kejadian yang sudah dirilis; situs ini bukan sistem Earthquake Early Warning (EEW) dan tidak memprediksi gempa.
- Feed peringatan cuaca BMKG dapat berisi daftar per provinsi. Filter provinsi pada prototipe ini mencocokkan teks judul/deskripsi, bukan validasi geospasial polygon sampai titik GPS.
- Notifikasi bekerja saat halaman website terbuka dan polling berjalan. Browser dapat membatasi timer saat tab di latar belakang.
- Notifikasi saat website ditutup memerlukan layanan Web Push, server backend, dan subscription push yang belum disertakan.
- Tidak semua jenis bencana memiliki feed otomatis pada prototipe ini.
- Kegagalan API ditampilkan sebagai data gagal dimuat, bukan sebagai kondisi aman.
- Nomor darurat dapat berbeda cakupannya di setiap daerah. Pastikan nomor dan ketersediaan layanan lokal sebelum digunakan.

## Struktur folder

```text
SiagaNusantara_Web/
├── server.js
├── package.json
├── README.md
└── public/
    ├── index.html
    ├── styles.css
    ├── app.js
    ├── manifest.webmanifest
    ├── service-worker.js
    └── icon.svg
```

## Catatan presentasi

Website ini adalah prototipe edukasi dan pemantauan berbasis data publik. Untuk penggunaan operasional dibutuhkan persetujuan/kerja sama instansi terkait, infrastruktur server yang andal, pengujian keamanan, validasi cakupan wilayah, serta integrasi sistem peringatan resmi.
