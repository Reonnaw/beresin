# Beresin

Diagnostik kerusakan laptop modular dalam 3D. Pengguna membongkar laptop per modul, memilih gejala kerusakan, membeli spare part, dan booking servis.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Supabase (Postgres, Auth, RLS) · React Three Fiber + drei · Zustand

## Menjalankan

```bash
pnpm install
cp .env.example .env.local   # isi URL dan anon key dari Supabase Dashboard > Project Settings > API
                             # SKETCHFAB_API_KEY opsional: tanpa key, hero memakai laptop 3D prosedural
pnpm dev
```

### Database

Jalankan skema lalu data contoh di project Supabase, lewat SQL Editor atau Supabase CLI:

1. `supabase/migrations/20261121000000_init_schema.sql`: enum, tabel, trigger, RLS, dan fungsi `place_order`.
2. `supabase/migrations/20261121000001_grant_api_roles.sql`: hak akses tabel untuk role `anon` dan `authenticated`.
3. `supabase/migrations/20261207000000_part_reviews.sql`: tabel `part_reviews` untuk rating dan ulasan. Hanya pembeli dengan pesanan yang tidak dibatalkan yang bisa mengulas, satu ulasan per part.
4. `supabase/migrations/20261211000000_customer_admin_roles.sql`: dua role, `customer` (bawaan) dan `admin`. Admin boleh mengubah status, harga, dan stok.
5. `supabase/migrations/20261211000001_order_status.sql`: waktu bayar, dan stok kembali saat pesanan dibatalkan.
6. `supabase/migrations/20261211000002_site_reviews.sql`: ulasan tentang website, satu per akun.
7. `supabase/migrations/20261211000004_booking_without_series.sql`: booking tanpa seri laptop, estimasi biaya dihitung database, dan batas panjang teks.
8. `supabase/migrations/20261212000000_ai_knowledge_base.sql`: pgvector, tabel `knowledge_chunks` (basis pengetahuan asisten AI), RLS tertutup, dan fungsi pencarian `match_knowledge_chunks`.
9. `supabase/migrations/20261216000000_part_sales.sql`: fungsi `part_sales` yang memberi total terjual per part (tanpa data pembeli) untuk rekomendasi di beranda.
10. `supabase/seed.sql`: dua tipe laptop, daftar kerusakan, dan katalog spare part.

Dengan CLI yang sudah di-link: `supabase db push`, lalu jalankan `seed.sql`.

Data demo opsional, dijalankan sekali di SQL Editor setelah `seed.sql`. Akunnya tanpa kata sandi, jadi tidak bisa dipakai masuk, dan aman dijalankan ulang:

- `supabase/seed_site_reviews.sql`: tiga ulasan website untuk beranda.
- `supabase/seed_part_orders.sql`: riwayat pembelian spare part, yaitu 15 pesanan yang sudah sampai dari 7 pembeli dalam 70 hari terakhir, beserta ulasan part dari pembelinya. Mengisi rating di katalog, rekomendasi beranda, dan grafik pemasukan admin. Semua akun baru adalah customer. Untuk menjadikan akun admin, daftar lewat website, lalu jalankan di SQL Editor:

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

## Halaman

| Route | Isi |
| --- | --- |
| `/` | Beranda: panggung 3D laptop di atas pedestal dengan part yang melayang, ringkasan modul, alur kerja, part rekomendasi (rating pembeli, lalu jumlah terjual) |
| `/workbench` | Workbench: laptop 3D yang digambar penuh lewat kode (tanpa file model), exploded view, nama tiap bagian, panduan upgrade untuk pemula, checklist gejala, estimasi biaya |
| `/spare-parts` | Katalog spare part, filter modul, status stok, rating dan ulasan pembeli |
| `/spare-parts/[sku]` | Detail spare part dan kerusakan yang diatasi |
| `/cart` | Keranjang (disimpan di localStorage) |
| `/checkout` | Checkout; pesanan dibuat oleh `place_order` |
| `/service/book` | Booking servis berisi hasil diagnosis Workbench |
| `/service/track` | Status tiket servis |
| `/login`, `/register` | Autentikasi email atau Google lewat Supabase; customer diarahkan ke `/account`, admin ke `/admin` |
| `/forgot-password`, `/reset-password` | Minta link reset lewat email, lalu buat kata sandi baru |
| `/account` | Dashboard customer: pesanan, tiket servis, data diri, ulasan tentang website |
| `/account/orders/[id]` | Detail dan status satu pesanan |
| `/admin` | Dashboard admin: pesanan siap kirim, jadwal yang perlu dikonfirmasi, stok menipis, pemasukan 14 hari |
| `/admin/orders`, `/admin/bookings`, `/admin/parts`, `/admin/reviews` | Kelola pesanan, servis, harga dan stok, ulasan website. Selain admin mendapat 404 |

| Script | Fungsi |
| --- | --- |
| `pnpm dev` | Dev server |
| `pnpm build` | Build produksi |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | Cek tipe TypeScript |
| `pnpm test` | Unit test logika murni (`node --test`, file `*.test.mjs`) |
| `pnpm db:types` | Generate ulang `types/database.ts` dari project Supabase yang sudah di-link (`supabase link`) |

## Asisten AI (RAG)

Tombol **Tanya AI** di pojok kanan bawah semua halaman membuka asisten untuk troubleshooting laptop dan panduan memakai Beresin. Jawabannya berasal dari basis pengetahuan (`knowledge/`, pgvector di Supabase) dan data langsung dari tabel Supabase (harga, stok, rating, kerusakan); LLM-nya Grok (xAI) dan embedding dijalankan lokal (`multilingual-e5-small`). Lihat `INTEGRATION_GUIDE.md` untuk instalasi, deploy di Vercel, ingestion, dan pengujian.

| Script | Fungsi |
| --- | --- |
| `pnpm ai:ingest` | Embed dan simpan dokumen `knowledge/` ke Supabase (aman dijalankan ulang; `-- --check` hanya validasi) |
| `pnpm ai:probe -- "pertanyaan"` | Lihat hasil retrieval beserta skor kemiripan untuk kalibrasi `RAG_MIN_SIMILARITY` |

## Struktur

```
app/                       Route: page tetap tipis, hanya menyusun komponen fitur
components/ui/             Primitive UI: Button, Badge, Card, Field, Eyebrow, EmptyState, LoadingText, gaya link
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

## Foto spare part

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
