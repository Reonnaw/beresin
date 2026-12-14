---
source_id: beresin-spare-part
title: Mencari spare part, keranjang, dan checkout
source_type: beresin_docs
category: spare-parts
language: id
---

## Katalog Spare Part

Buka menu Spare Part (/spare-parts). Katalog berisi part yang aktif, ditampilkan seperti toko biasa: setiap kartu punya foto, modul, status stok, nama, kode SKU, rating rata-rata dan jumlah ulasan, harga, dan tombol Tambah ke keranjang. Seluruh kartu bisa diklik untuk membuka detail part. Penyaringan hanya per modul (Layar, Keyboard, Baterai, Kipas, SSD, RAM, Expansion Card, Motherboard) lewat tombol filter di bagian atas, dan alamatnya bisa dibagikan. Katalog tidak menyaring per seri laptop dan tidak menampilkan info kompatibilitas seri.

## Halaman detail part

Alamat /spare-parts/[sku] menampilkan foto ilustrasi (barang yang dikirim bisa berbeda tampilan, lengkap dengan kredit foto), nama, rating, deskripsi, modul, harga, status stok, daftar Mengatasi kerusakan untuk modul tersebut, dan bagian Rating dan ulasan.

## Status stok

- Tersedia: stok lebih dari 5 unit.
- Sisa N: stok 5 unit atau kurang.
- Stok habis: stok 0, tidak bisa ditambahkan ke keranjang.

Harga dan stok terbaru selalu berasal dari database, bukan dari dokumen ini.

## Keranjang

Tambahkan part lewat tombol di kartu atau halaman detail. Jumlah dibatasi sesuai stok. Isi keranjang disimpan di browser (localStorage) dan dilihat di /cart lewat tautan keranjang di bagian atas.

## Checkout dan pesanan

Di /checkout kamu mengisi alamat lengkap (nama penerima, jalan, kota, kode pos; maksimal 500 karakter) lalu menekan Buat pesanan. Pesanan hanya bisa dibuat setelah masuk. Harga dihitung ulang dari database dan stok disisihkan saat pesanan dibuat; jika stok tidak cukup, pesanan gagal dengan pesan penjelasan dan tidak ada yang tersimpan setengah jalan.

Status pesanan: Menunggu pembayaran, Dibayar (dana ditahan escrow), Sudah dibayar, Dikirim, Diterima, dan Dibatalkan. Detail dan status tiap pesanan ada di /account dan /account/orders/[id]. Jika pesanan dibatalkan, stok part dikembalikan. Pembayaran dilakukan online lewat tombol "Bayar Sekarang" di halaman pesanan (QRIS, e-wallet, atau virtual account lewat Midtrans). Dana ditahan escrow dan baru dirilis setelah pesanan diterima. Setelah status Diterima, kamu bisa menulis ulasan di halaman part.
