# Beresin

Website diagnosis kerusakan laptop modular dalam 3D. Sebelum membuka satu baut pun, pengguna bisa membongkar laptop di layar, melihat letak tiap bagian, memilih gejala yang dialami, lalu mendapat kisaran biaya dan waktu perbaikan. Dari situ ada dua jalan: membeli spare part dan memasangnya sendiri, atau booking teknisi.

Website live: **https://beresin.naithef.my.id**

![Beranda Beresin: laptop 3D di atas pedestal dengan part yang melayang di sekitarnya](docs/screenshots/01-beranda.webp)

## Masalah yang diselesaikan

Saat laptop rusak, kebanyakan orang tidak tahu bagian mana yang bermasalah, berapa biayanya, atau apakah bisa diperbaiki sendiri. Akibatnya mereka langsung datang ke tempat servis tanpa gambaran harga, atau membongkar sendiri tanpa tahu letak komponennya. Beresin memberi gambaran itu lebih dulu: letak komponen, gejala yang cocok, estimasi biaya, part yang dibutuhkan, dan teknisi kalau tidak mau mengerjakan sendiri.

## Fitur utama

### 1. Workbench: bongkar laptop dalam 3D

![Workbench: laptop 3D dengan casing terbuka dan nama tiap bagian](docs/screenshots/02-workbench.webp)

Laptop di halaman `/workbench` digambar seluruhnya lewat kode (React Three Fiber), tanpa file model 3D. Pengguna bisa:

- memutar, memperbesar, dan menggeser tampilan laptop;
- membuka casing dengan tombol **Tertutup / Setengah / Terbuka** atau slider, sehingga tiap modul bergeser keluar dari tempatnya (exploded view);
- menampilkan nama tiap bagian langsung di atas modelnya;
- mengklik satu modul untuk membaca fungsinya, letaknya, dan tingkat kesulitan upgrade-nya. Fitur ini dibuat untuk pemula yang belum pernah membuka laptop.

### 2. Diagnosis gejala dan estimasi biaya

<img src="docs/screenshots/03-diagnosis.webp" alt="Panel diagnosis: dua gejala kipas dicentang, hasil diagnosis menampilkan estimasi biaya dan waktu" width="360" align="right">

Setiap modul punya daftar gejala, misalnya *Overheat* atau *Kipas berisik* untuk kipas. Setiap gejala punya tingkat keparahan, kisaran biaya, dan lama pengerjaan. Gejala yang dicentang masuk ke **Hasil diagnosis**, yang menjumlahkan estimasi biaya dan waktu dari semua temuan.

Modul yang bermasalah ditandai **Rusak** di daftar modul dan diberi warna di model 3D. Tombol **Booking servis** membawa hasil diagnosis ini ke formulir booking, jadi teknisi sudah tahu masalahnya sebelum datang.

Data gejala dan biaya disimpan di tabel `diagnostic_issues` di Supabase. Estimasi di formulir booking dihitung ulang oleh database, bukan diambil dari browser.

<br clear="right">

### 3. Tema terang dan gelap

![Workbench dalam tema gelap](docs/screenshots/04-tema-gelap.webp)

Pengguna bisa memilih Terang, Gelap, atau Ikuti sistem. Seluruh halaman ikut berganti tema, termasuk scene 3D: lantai grid, pencahayaan, dan material laptop membaca warna dari token tema yang sama. Pilihan disimpan di browser dan diterapkan sebelum halaman tampil, jadi tidak ada kedipan putih saat reload.

### 4. Katalog spare part

![Katalog spare part dengan filter modul, foto, stok, rating, dan harga](docs/screenshots/05-katalog.webp)

Halaman `/spare-parts` menampilkan semua part dengan foto, status stok (*Tersedia*, *Sisa 3*, *Stok habis*), rating pembeli, dan harga. Filter di atas menyaring part per modul. Part yang stoknya habis tetap tampil, tapi tombol belinya nonaktif.

### 5. Detail part dengan rating dan ulasan pembeli

![Detail Baterai 61Wh: foto, harga, kerusakan yang diatasi, ringkasan rating, dan ulasan](docs/screenshots/06-detail-part.webp)

Halaman detail menampilkan deskripsi, stok, kerusakan yang bisa diatasi part itu (terhubung dengan data diagnosis), ringkasan rating per bintang, dan ulasan pembeli. **Hanya akun yang benar-benar membeli part itu yang bisa mengulas**, satu ulasan per part. Aturan ini dijaga oleh RLS di database, bukan hanya oleh tampilan.

### 6. Rekomendasi part di beranda

![Section Part pilihan pembeli di beranda](docs/screenshots/07-rekomendasi.webp)

Beranda menampilkan empat part terbaik dengan urutan berikut:

1. **Rating yang ditimbang jumlah ulasan.** Setiap part dianggap sudah punya 3 ulasan bayangan bernilai 3,5. Dengan begitu satu ulasan bintang 5 tidak mengalahkan dua puluh ulasan bintang 4,8.
2. **Jumlah terjual** sebagai penentu kalau skornya sama, atau kalau part belum punya ulasan.
3. **Hanya part yang ada stoknya.**

Jumlah terjual diambil dari fungsi database `part_sales`, yang hanya memberi total per part tanpa data pembeli. Daftar ini di-cache supaya beranda tetap cepat. Logika pengurutannya ada di `features/spare-parts/lib/recommend.ts` dan diuji di `recommend.test.mjs`.

### 7. Keranjang dan checkout

![Keranjang berisi dua part dengan ringkasan subtotal](docs/screenshots/08-keranjang.webp)

Keranjang disimpan di browser, jadi bisa diisi tanpa login. Saat checkout, browser hanya mengirim id part dan jumlahnya. Harga dan stok dihitung ulang oleh fungsi database `place_order` dalam satu transaksi: kalau satu item gagal, seluruh pesanan dibatalkan dan stok tidak terpotong setengah jalan.

### 8. Akun: email atau Google

![Halaman masuk dengan tombol Masuk dengan Google dan formulir email](docs/screenshots/09-masuk.webp)

Pengguna bisa daftar dengan email dan kata sandi (dengan konfirmasi email dan reset kata sandi lewat link), atau langsung **Masuk dengan Google**. Setelah masuk, customer diarahkan ke `/account`, admin ke `/admin`, dan teknisi ke `/technician`. Diagnosis 3D tetap bisa dipakai tanpa akun.

### Fitur lainnya

| Fitur | Penjelasan |
| --- | --- |
| **Booking dan lacak servis** | Booking teknisi berisi hasil diagnosis dari Workbench, lalu status tiketnya bisa dipantau di `/service/track`. |
| **Dashboard customer** | Pesanan, tiket servis, kartu garansi, data diri, dan ulasan tentang website, semua di `/account`. |
| **Dashboard admin** | Pesanan siap kirim, jadwal yang perlu dikonfirmasi, stok menipis, grafik pemasukan 14 hari, serta pengelolaan pesanan, servis, harga, stok, ulasan, escrow, dan klaim garansi. |
| **Dashboard teknisi** | Daftar tiket yang ditugaskan, unggah bukti kerja, dan riwayat saldo. |
| **Pembayaran dan escrow** | Pembayaran lewat Midtrans Snap (sandbox). Dana ditahan dulu dan baru diteruskan setelah customer mengonfirmasi pekerjaan selesai. |
| **Garansi digital** | Kartu garansi terbit setelah pekerjaan dikonfirmasi. Siapa pun bisa memverifikasinya lewat QR di `/garansi/[uuid]`, dan sidik jari buktinya bisa dicatat di Polygon Amoy. |
| **Asisten AI** | Tombol **Tanya AI** di setiap halaman untuk troubleshooting laptop dan panduan memakai Beresin (lihat bagian [Asisten AI](#asisten-ai-rag)). |

## Alur pengguna

1. Buka **Workbench**, buka casing, lalu klik modul yang dicurigai.
2. Centang gejala yang dialami. Estimasi biaya dan waktu langsung muncul.
3. Pilih jalan keluarnya:
   - **Ganti sendiri:** klik *Lihat spare part*, masukkan ke keranjang, lalu checkout dan bayar.
   - **Dibantu teknisi:** klik *Booking servis*, pilih jadwal, lalu pantau tiketnya.
4. Setelah part sampai atau servis selesai, konfirmasi pekerjaan. Kartu garansi terbit, dan kamu bisa memberi ulasan.

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Actions, `cacheComponents`), React 19, TypeScript |
| Tampilan | Tailwind CSS v4, token tema di `app/globals.css` |
| 3D | React Three Fiber, drei, three.js |
| State | Zustand (workbench, diagnosis, keranjang) |
| Backend | Supabase: Postgres, Auth (email dan Google), Row Level Security, Storage |
| Pembayaran | Midtrans Snap (sandbox) |
| AI | Groq (LLM), pgvector, embedding lokal `multilingual-e5-small` |
| Deploy | Vercel, region Singapura |

## Menjalankan

```bash
pnpm install
cp .env.example .env.local   # isi URL dan anon key dari Supabase Dashboard > Project Settings > API
                             # SKETCHFAB_API_KEY opsional: tanpa key, hero memakai laptop 3D prosedural
pnpm dev
```

Buka `http://localhost:3000`.

### Database

Jalankan skema lalu data contoh di project Supabase, lewat SQL Editor atau Supabase CLI, sesuai urutan:

1. `supabase/migrations/20261121000000_init_schema.sql`: enum, tabel, trigger, RLS, dan fungsi `place_order`.
2. `supabase/migrations/20261121000001_grant_api_roles.sql`: hak akses tabel untuk role `anon` dan `authenticated`.
3. `supabase/migrations/20261207000000_part_reviews.sql`: tabel `part_reviews` untuk rating dan ulasan. Hanya pembeli dengan pesanan yang tidak dibatalkan yang bisa mengulas, satu ulasan per part.
4. `supabase/migrations/20261211000000_customer_admin_roles.sql`: dua role, `customer` (bawaan) dan `admin`. Admin boleh mengubah status, harga, dan stok.
5. `supabase/migrations/20261211000001_order_status.sql`: waktu bayar, dan stok kembali saat pesanan dibatalkan.
6. `supabase/migrations/20261211000002_site_reviews.sql`: ulasan tentang website, satu per akun.
7. `supabase/migrations/20261211000004_booking_without_series.sql`: booking tanpa seri laptop, estimasi biaya dihitung database, dan batas panjang teks.
8. `supabase/migrations/20261212000000_ai_knowledge_base.sql`: pgvector, tabel `knowledge_chunks` (basis pengetahuan asisten AI), RLS tertutup, dan fungsi pencarian `match_knowledge_chunks`.
9. `supabase/migrations/20261213000000_payment_escrow.sql`: transaksi Midtrans dan buku escrow.
10. `supabase/migrations/20261214000000_work_proof_warranty.sql`: bukti kerja, konfirmasi customer, dan kartu garansi.
11. `supabase/migrations/20261215000000_warranty_claims.sql`: klaim garansi dan verifikasi publik.
12. `supabase/migrations/20261216000000_part_sales.sql`: fungsi `part_sales` yang memberi total terjual per part (tanpa data pembeli) untuk rekomendasi di beranda.
13. `supabase/seed.sql`: dua tipe laptop, daftar kerusakan, dan katalog spare part.

Dengan CLI yang sudah di-link: `supabase db push`, lalu jalankan `seed.sql`.

Data demo opsional, dijalankan sekali di SQL Editor setelah `seed.sql`. Akunnya tanpa kata sandi, jadi tidak bisa dipakai masuk, dan aman dijalankan ulang:

- `supabase/seed_site_reviews.sql`: tiga ulasan website untuk beranda.
- `supabase/seed_part_orders.sql`: riwayat pembelian spare part, yaitu 15 pesanan yang sudah sampai dari 7 pembeli dalam 70 hari terakhir, beserta ulasan part dari pembelinya. Data ini mengisi rating di katalog, rekomendasi beranda, dan grafik pemasukan admin.

Semua akun baru adalah customer. Untuk menjadikan akun admin, daftar lewat website, lalu jalankan di SQL Editor:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'email-admin@contoh.com');
```

### Email akun

Link konfirmasi dan reset kata sandi kembali ke `/auth/callback`. Di Supabase Dashboard > Authentication > URL Configuration, isi Site URL dengan alamat website, lalu tambahkan `http://localhost:3000/**` dan `https://domain-kamu/**` ke Redirect URLs. Email bawaan Supabase sangat dibatasi jumlahnya, jadi pasang SMTP sendiri di Authentication > Emails sebelum dipakai orang banyak.

### Masuk dengan Google

1. Di Google Cloud Console > APIs & Services > Credentials, buat OAuth client ID bertipe Web application. Isi Authorized redirect URI dengan `https://<project-ref>.supabase.co/auth/v1/callback` (tertera di halaman provider Google di Supabase).
2. Di Supabase Dashboard > Authentication > Sign In / Providers > Google, aktifkan, lalu tempel Client ID dan Client Secret.
3. Redirect URLs di atas sudah mencakup `/auth/callback`, jadi tidak perlu diubah.

Akun Google baru otomatis menjadi customer: trigger `handle_new_user` mengambil nama dari profil Google dan kolom `role` bawaannya `customer`.

## Daftar halaman

| Route | Isi |
| --- | --- |
| `/` | Beranda: panggung 3D laptop di atas pedestal dengan part yang melayang, ringkasan modul, alur kerja, part rekomendasi, ulasan website |
| `/workbench` | Workbench: laptop 3D yang digambar penuh lewat kode (tanpa file model), exploded view, nama tiap bagian, panduan upgrade untuk pemula, checklist gejala, estimasi biaya |
| `/spare-parts` | Katalog spare part, filter modul, status stok, rating dan ulasan pembeli |
| `/spare-parts/[sku]` | Detail spare part dan kerusakan yang diatasi |
| `/cart` | Keranjang (disimpan di localStorage) |
| `/checkout` | Checkout; pesanan dibuat oleh `place_order` |
| `/service/book` | Booking servis berisi hasil diagnosis Workbench |
| `/service/track` | Status tiket servis |
| `/login`, `/register` | Autentikasi email atau Google lewat Supabase; customer diarahkan ke `/account`, admin ke `/admin`, teknisi ke `/technician` |
| `/forgot-password`, `/reset-password` | Minta link reset lewat email, lalu buat kata sandi baru |
| `/account` | Dashboard customer: pesanan, tiket servis, garansi, data diri, ulasan tentang website |
| `/account/orders/[id]` | Detail dan status satu pesanan |
| `/account/warranties/[id]` | Kartu garansi digital beserta QR verifikasinya |
| `/garansi/[uuid]` | Verifikasi garansi untuk publik, tanpa login |
| `/technician`, `/technician/tickets/[id]` | Dashboard teknisi: tiket yang ditugaskan, bukti kerja, saldo |
| `/admin` | Dashboard admin: pesanan siap kirim, jadwal yang perlu dikonfirmasi, stok menipis, pemasukan 14 hari |
| `/admin/orders`, `/admin/bookings`, `/admin/parts`, `/admin/reviews`, `/admin/escrow`, `/admin/claims` | Kelola pesanan, servis, harga dan stok, ulasan website, escrow, dan klaim garansi. Selain admin mendapat 404 |

| Script | Fungsi |
| --- | --- |
| `pnpm dev` | Dev server |
| `pnpm build` | Build produksi |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | Cek tipe TypeScript |
| `pnpm test` | Unit test logika murni (`node --test`, file `*.test.mjs`) |
| `pnpm db:types` | Generate ulang `types/database.ts` dari project Supabase yang sudah di-link (`supabase link`) |

## Asisten AI (RAG)

Tombol **Tanya AI** di pojok kanan bawah semua halaman membuka asisten untuk troubleshooting laptop dan panduan memakai Beresin. Jawabannya berasal dari basis pengetahuan (`knowledge/`, pgvector di Supabase) dan data langsung dari tabel Supabase (harga, stok, rating, kerusakan); LLM-nya Groq dan embedding dijalankan lokal (`multilingual-e5-small`). Lihat `INTEGRATION_GUIDE.md` untuk instalasi, deploy di Vercel, ingestion, dan pengujian.

| Script | Fungsi |
| --- | --- |
| `pnpm ai:ingest` | Embed dan simpan dokumen `knowledge/` ke Supabase (aman dijalankan ulang; `-- --check` hanya validasi) |
| `pnpm ai:probe -- "pertanyaan"` | Lihat hasil retrieval beserta skor kemiripan untuk kalibrasi `RAG_MIN_SIMILARITY` |

## Struktur

```
app/                       Route: page tetap tipis, hanya menyusun komponen fitur
components/ui/             Primitive UI: Button, Badge, Card, Field, FilterChip, EmptyState, LoadingText, gaya link
components/layout/         Shell aplikasi: header, footer, navigasi, page header
components/theme/          Tema terang/gelap: token, script anti-flash, provider, switcher
components/three/          Pencahayaan 3D bersama, dan gambar diam yang tampil sebelum kanvas dimulai
features/<domain>/
  components/              Komponen fitur (home, workbench, diagnostic, spare-parts, reviews, cart, checkout, service, auth, account, admin)
  components/three/        Objek 3D prosedural (beranda: pedestal, lantai grid, laptop, part melayang)
  data/                    Konten statis beranda
  services/                Query Supabase sisi server (server-only)
  lib/                     Logika murni yang bisa dites
  actions.ts               Server Action
stores/                    Zustand: workbench (3D), diagnosis, keranjang
hooks/                     Hook bersama, termasuk useScenePalette untuk warna three.js
lib/                       Format, konstanta, validasi, client Supabase, layanan Sketchfab
types/                     Tipe skema Supabase dan tipe domain
supabase/                  Migrasi SQL dan seed
proxy.ts                   Refresh session Supabase di setiap request
knowledge/                 Dokumen basis pengetahuan asisten AI (Markdown)
embedding-service/         Layanan embedding lokal (Python, multilingual-e5-small)
scripts/                   Ingestion knowledge base dan probe retrieval
```

## Screenshot dan foto

Screenshot di `docs/screenshots/` diambil dari build lokal dengan data demo, di layar 1440 px. Halaman yang butuh login (booking, akun, admin, teknisi) tidak ikut difoto.

Foto di `features/spare-parts/photos/` berasal dari Wikimedia Commons dan sudah dipotong ke rasio 4:3. Penulis, lisensi, dan tautan aslinya ada di `features/spare-parts/data/part-photos.ts` dan tampil di halaman detail. Foto berlisensi CC BY-SA tetap berlisensi sama setelah dipotong.

## Logo

Huruf b-nya adalah slot di laptop, dan kartu oranye adalah modul yang sedang didorong masuk. Di website logo digambar oleh `components/layout/wordmark.tsx`. Untuk laporan atau slide, pakai file di `brand/`: `logo.svg` untuk latar terang, `logo-gelap.svg` untuk latar gelap, dan `ikon.svg` untuk simbolnya saja.

## Tema

Light dan dark mode memakai CSS custom properties di `app/globals.css`, dipilih lewat `<html data-theme>`.

- Pilihan pengguna (Terang, Gelap, Ikuti sistem) disimpan di `localStorage`. Script di `<head>` menerapkannya sebelum halaman tampil, jadi tidak ada kedipan tema saat reload.
- Token mengikuti nama spesifikasi (`--bg-canvas`, `--text-primary`, `--accent-primary`, `--status-fault`, ...). Kelas Tailwind (`bg-surface`, `text-muted`, `text-danger`) memetakan ke token tersebut.
- Warna aksen dan status dipakai apa adanya untuk isian, ring, dan aksen 3D. Teks memakai varian `-ink` yang lolos kontras 4.5:1; `components/theme/contrast.test.mjs` menjaga hal ini.
- Kanvas 3D membaca token `--scene-*` lewat `useScenePalette`, sehingga grid, pedestal, cahaya, dan material ikut berganti tema. Warna fisik part (PCB, emas, tembaga) tetap.
- Huruf: Instrument Sans untuk teks, Bricolage Grotesque untuk judul (`h1`-`h3` dan kelas `font-display`). Angka memakai `tabular-nums`, tanpa font mono.

## Animasi scroll

`components/ui/scroll-progress.tsx` menulis progres scroll `--p` (0 sampai 1) ke setiap elemen yang memakai `scrollMotion()`. Kelas di `app/globals.css` membaca nilai itu:

| Kelas | Efek |
| --- | --- |
| `rise`, `slide-in`, `wipe`, `unveil` | Masuk dari bawah, dari kiri, atau terbuka seperti tirai |
| `stagger`, `flow-step` | Anak elemen datang bergiliran sesuai `motionStep(i)` |
| `draw`, `approach` | Garis tergambar melintang, panel maju mendekat |
| `recede`, `lift` | Mode `leave`: hero mengecil dan teks naik saat discroll lewat |

Mode `pin` dipakai untuk section tinggi dengan isi `sticky`. Tanpa JavaScript atau dengan `prefers-reduced-motion`, semua elemen tampil di posisi akhir.

## Keamanan

- **Kata sandi** tidak pernah disimpan atau dicatat oleh aplikasi ini. Supabase Auth menyimpannya sebagai hash bcrypt.
- **Reset kata sandi** memakai link sekali pakai yang hanya berlaku di browser yang memintanya (PKCE). Jawabannya sama untuk email yang terdaftar maupun tidak. Setelah diganti, sesi di perangkat lain dikeluarkan.
- **Input** divalidasi di Server Action, lalu dijaga lagi oleh database: RLS, hak akses per kolom, batas panjang teks, dan harga yang dihitung sendiri.
- **API key** rahasia hanya ada di `.env.local` (di-ignore git) tanpa awalan `NEXT_PUBLIC_`. URL dan anon key Supabase memang publik; datanya dilindungi RLS.

## Performa

Function Vercel dijalankan di Singapura (`vercel.json`) karena database Supabase-nya di sana. Kalau project Supabase pindah region, ubah juga di sini.

Mesin 3D baru diunduh saat pengunjung pertama kali menyentuh, scroll, atau menggerakkan mouse (`hooks/use-interacted.ts`). Sebelum itu tampil gambar diam dari `features/home/stills/` dan `features/workbench/stills/`. Kalau tampilan awal scene berubah, ambil ulang gambarnya.

## Konvensi

- Client Supabase server dibuat per request lewat `createClient()` di `lib/supabase/server.ts`, jangan dibagi antar request.
- Harga disimpan sebagai integer Rupiah penuh.
- Data dari request (cookie, `searchParams`, `params`) dibaca di dalam `<Suspense>` karena `cacheComponents` aktif.
- Harga, stok, dan estimasi biaya selalu dihitung ulang di server; data dari browser hanya berisi id dan jumlah.
- Commit mengikuti [Conventional Commits](https://www.conventionalcommits.org/).
