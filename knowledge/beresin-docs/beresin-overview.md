---
source_id: beresin-overview
title: Gambaran umum aplikasi Beresin
source_type: beresin_docs
category: overview
language: id
---

## Apa itu Beresin

Beresin adalah aplikasi web untuk diagnosis kerusakan laptop modular dalam 3D. Pengguna membongkar laptop per modul di layar, memilih gejala kerusakan, melihat kisaran biaya dan lama pengerjaan, membeli spare part, dan membooking servis teknisi.

## Halaman yang tersedia

- Beranda (/): panggung 3D laptop di atas pedestal dengan part yang melayang, ringkasan delapan modul, tiga langkah alur kerja, ulasan pelanggan tentang Beresin, dan ajakan di bagian bawah.
- Workbench (/workbench): laptop 3D, exploded view, nama tiap bagian, kartu penjelasan untuk pemula, checklist gejala, dan estimasi biaya.
- Spare Part (/spare-parts): katalog dengan foto, filter modul, status stok, serta rating dan ulasan pembeli. Detail satu part ada di /spare-parts/[sku].
- Keranjang (/cart) dan Checkout (/checkout): memesan spare part.
- Booking Servis (/service/book): membuat tiket servis bersama hasil diagnosis.
- Lacak Servis (/service/track): melihat status tiket servis.
- Akun saya (/account): pesanan, tiket servis, data diri, dan ulasan tentang Beresin.
- Masuk (/login), Daftar (/register), Lupa kata sandi (/forgot-password).

Menu utama di bagian atas berisi Workbench, Spare Part, Booking Servis, dan Lacak Servis. Di sisi kanan ada pengatur tema (Terang, Gelap, atau ikuti sistem), tautan keranjang, dan tombol Masuk atau menu akun.

## Perlu akun atau tidak

Diagnosis di Workbench, beranda, dan katalog tidak butuh akun. Akun diperlukan saat checkout part, booking servis, melacak tiket, dan menulis ulasan.

## Prinsip penting

- Hasil diagnosis adalah perkiraan awal dari gejala yang dipilih pengguna, bukan pemeriksaan fisik. Pemeriksaan pasti dilakukan teknisi.
- Harga, stok, dan estimasi biaya selalu dihitung ulang di server; angka di browser hanya tampilan.
- Beresin tidak memperbaiki laptop dari jauh. Setelah booking, laptop tetap dibawa ke teknisi, atau teknisi datang jika memilih servis ke rumah.
