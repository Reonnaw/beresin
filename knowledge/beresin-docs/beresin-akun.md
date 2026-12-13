---
source_id: beresin-akun
title: Akun, masuk, lupa kata sandi, dan halaman Akun saya
source_type: beresin_docs
category: account
language: id
---

## Daftar dan masuk

Daftar di /register dengan nama lengkap, email, dan kata sandi, atau masuk di /login. Setelah masuk, kamu dikembalikan ke halaman yang tadi ingin dibuka; customer diarahkan ke Akun saya. Link konfirmasi email kembali ke aplikasi lewat /auth/callback.

## Lupa kata sandi

Di halaman masuk pilih Lupa kata sandi?, isi email, dan tekan Kirim link. Pesan yang muncul sama untuk email yang terdaftar maupun tidak. Buka link dari email di browser yang sama dengan yang meminta, lalu buat kata sandi baru di /reset-password. Setelah diganti, sesi di perangkat lain dikeluarkan.

## Akun saya

Halaman /account menyapa dengan nama depanmu dan menampilkan langkah berikutnya, misalnya jumlah pesanan yang menunggu pembayaran atau jadwal servis terdekat. Isinya: daftar Pesanan (buka satu pesanan untuk melihat statusnya), Tiket servis, Data diri (nama dan telepon), dan Ulasan tentang beresin.

## Peran akun

Semua akun baru adalah customer. Ada juga peran admin untuk pengelola toko, yang punya dashboard sendiri di /admin untuk mengelola pesanan, servis, harga dan stok, serta ulasan website. Halaman admin tidak bisa dibuka akun lain.
