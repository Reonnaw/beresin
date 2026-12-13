---
source_id: beresin-hasil-diagnosis
title: Membaca hasil diagnosis dan estimasi biaya
source_type: beresin_docs
category: diagnosis
language: id
---

## Kartu Hasil diagnosis

Di Workbench, kartu Hasil diagnosis menampilkan jumlah temuan, daftar kerusakan yang kamu centang beserta nama modulnya, Estimasi biaya, dan Estimasi waktu. Jika belum ada yang dipilih, kartu menyatakan belum ada kerusakan yang dipilih.

## Cara estimasi dihitung

Estimasi biaya adalah jumlah kisaran biaya setiap kerusakan yang dipilih: batas bawah dijumlahkan dengan batas bawah, batas atas dengan batas atas, sehingga hasilnya berupa rentang. Estimasi waktu adalah jumlah perkiraan durasi pengerjaan. Angka ini perkiraan awal, bukan harga akhir; biaya sebenarnya ditentukan teknisi setelah memeriksa laptop. Angka terbaru diambil dari daftar kerusakan di database, bukan dari dokumen ini.

## Tingkat keparahan

Setiap kerusakan punya label tingkat: Ringan, Sedang, Berat, atau Kritis. Label ini membantu melihat seberapa mendesak masalahnya, tetapi bukan diagnosis pasti.

## Tombol di kartu hasil

- Part: membuka katalog spare part yang sudah difilter ke modul tersebut.
- Tanda silang: menghapus satu temuan.
- Booking servis: membuka formulir booking dengan temuanmu.
- Reset: mengosongkan semua temuan.

## Di tiket servis

Saat booking dibuat, biaya dihitung ulang oleh database dari data kerusakan, lalu angka batas atas disimpan sebagai estimasi tiket supaya tagihan akhir tidak melewati yang pernah kamu lihat. Di Lacak Servis estimasi tampil dengan tanda kurang dari atau sama dengan. Jika tidak ada temuan, tertulis Menunggu pemeriksaan.
