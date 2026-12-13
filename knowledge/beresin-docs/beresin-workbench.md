---
source_id: beresin-workbench
title: Cara memakai Workbench dan laptop 3D
source_type: beresin_docs
category: workbench
language: id
---

## Membuka Workbench

Pilih menu Workbench (/workbench). Halaman terbagi dua: kanvas 3D laptop di sisi kiri atau atas, dan panel di sisi kanan atau bawah. Urutan panel: kontrol Exploded view, kartu penjelasan modul yang dipilih, checklist gejala dan hasil diagnosis, lalu daftar modul.

## Laptop 3D

Laptop digambar penuh lewat kode, tanpa mengunduh file model. Isinya lengkap: chassis, mainboard, kipas yang berputar beserta heat pipe, baterai, RAM, SSD, kartu port, keyboard, touchpad, dan layar. Tiap bagian punya label nama yang melayang di atasnya.

- Seret pada kanvas untuk memutar sudut pandang, dan scroll atau cubit untuk zoom. Jarak zoom dibatasi dan menggeser (pan) tidak tersedia.
- Klik sebuah bagian untuk memilihnya. Klik area kosong untuk membatalkan pilihan.
- Warna seluruh bagian berubah saat disorot (hover), dipilih, atau ditandai rusak.
- Petunjuk di kanvas: seret untuk memutar, scroll untuk zoom, klik bagian untuk detailnya.

## Exploded view dan label

Slider Exploded view (0 sampai 100 persen) menarik bagian keluar dari casing supaya terlihat satu per satu. Kotak centang Tampilkan nama bagian menyalakan atau mematikan label. Tombol Rakit ulang mengembalikan semuanya ke keadaan awal.

## Daftar modul

Bagian Modul berisi delapan modul: Layar, Keyboard, Baterai, Kipas, SSD, RAM, Expansion Card, dan Motherboard. Daftar ini bisa dipakai dengan keyboard sebagai alternatif kanvas.

- Kotak centang di sebelah nama menampilkan atau menyembunyikan modul di kanvas.
- Klik nama modul untuk memilihnya.
- Modul yang punya temuan kerusakan diberi label Rusak.

## Kartu penjelasan modul

Saat sebuah bagian dipilih, muncul kartu dengan bahasa sederhana: nama dan sebutan teknisinya, Fungsinya, Letaknya, dan Ganti atau upgrade, plus lencana tingkat kesulitan upgrade (Mudah, Sedang, atau Sulit) dan tautan Lihat spare part untuk modul itu. Isi kartu per modul dijelaskan di dokumen panduan modul.

## Memilih gejala

Setelah modul dipilih, panel menampilkan gejala modul itu. Centang gejala yang sesuai dengan keluhanmu untuk mencatatnya sebagai temuan, hilangkan centang untuk membatalkannya. Jika belum ada modul dipilih, panel meminta kamu mengklik modul pada kanvas atau daftar modul.

Alamat seperti /workbench?module=battery membuka Workbench langsung pada modul itu. Nama modul yang dikenali: screen, keyboard, battery, fan, ssd, ram, expansion_card, motherboard.

## Penyimpanan temuan

Temuan diagnosis tersimpan di browser perangkatmu (localStorage), sehingga tetap ada saat halaman dimuat ulang dan ikut terbawa ke formulir booking. Menghapus data browser akan menghapusnya.
