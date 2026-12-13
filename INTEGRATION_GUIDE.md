# Panduan Integrasi: Asisten AI (RAG) untuk Beresin

Paket ini menambahkan asisten AI ke repository Beresin **versi terbaru di GitHub (`Reonnaw/beresin`, branch `main`, commit `a2428bf` saat paket dibuat)**: tema terang/gelap, katalog tanpa seri, rating dan ulasan, akun dan admin, Workbench dengan laptop 3D baru, dan deploy di Vercel. Semua path di ZIP relatif terhadap root repository, jadi cukup diekstrak ke root repo.

- **LLM:** Grok lewat xAI Responses API (`POST {XAI_BASE_URL}/responses`), hanya dipanggil dari server.
- **Embedding:** `intfloat/multilingual-e5-small` (384 dimensi), berjalan **lokal** sebagai layanan Python kecil. Tanpa API key penyedia embedding.
- **Retrieval:** Supabase Postgres + pgvector, lewat fungsi SQL `match_knowledge_chunks`.
- **Data dinamis** (harga, stok, rating, kerusakan dan biaya): query langsung ke tabel Supabase, tidak lewat embedding.
- **Tampilan:** mengikuti desain Beresin (token tema terang/gelap, font, tombol, kartu, lencana), dengan animasi halus yang mati otomatis jika pengguna memilih *reduced motion*.

---

## 0. Yang berubah dibanding versi paket sebelumnya

| Perubahan di Beresin | Penyesuaian di asisten |
| --- | --- |
| Katalog tanpa filter dan info seri; query spare part tidak lagi join `laptop_models` | Data harga/stok tidak lagi menyebut seri; jawaban dilarang menyimpulkan kompatibilitas seri (dicatat di dokumen batasan). |
| Rating dan ulasan part (`part_reviews`) | Asisten membaca **hanya angka bintang** untuk menghitung rata-rata dan jumlah ulasan (sama seperti katalog). Teks ulasan dan nama penulis tidak pernah dibaca. Jika tabel ulasan gagal dimuat, part tetap tampil tanpa rating. |
| Tabel `laptop_components` tidak lagi dipakai aplikasi | Query ke tabel itu dihapus. Penjelasan komponen kini berasal dari dokumen pengetahuan, termasuk `beresin-panduan-modul.md` yang disalin persis dari `module-guide.ts` (dijaga tes agar tidak melenceng). |
| Beranda dirampingkan, nota servis dan daftar harga di beranda sudah tidak ada | Dokumentasi beranda ditulis ulang. |
| Workbench: laptop 3D penuh lewat kode, label bagian, kartu panduan upgrade | Dokumen Workbench dan panduan modul ditulis ulang. |
| Booking tanpa pilih seri, akun/admin, reset kata sandi, ulasan website, status pesanan | Dokumen booking, lacak, akun, ulasan, dan spare part ditulis ulang. |
| Tema, font, komponen UI baru | Widget dibangun ulang dengan komponen dan token itu (lihat bagian 5). |
| Deploy di Vercel (`vercel.json`, region `sin1`) | Layanan embedding perlu bisa dijangkau dari Vercel: token Bearer opsional, `maxDuration`, panduan Cloudflare Tunnel (bagian 4). |
| Migration baru sampai `20261211000004` | Migration AI diberi timestamp `20261212000000` supaya urutannya setelah semuanya (Supabase CLI menolak migration yang lebih tua dari yang sudah terpasang). |

---

## 1. Keputusan arsitektur

| Keputusan | Pilihan | Alasan |
| --- | --- | --- |
| Menjalankan embedding | Layanan **Python + sentence-transformers** terpisah (FastAPI, 1 proses) | Cara resmi dan paling teruji untuk model E5 (prefix, normalisasi, tokenizer). Tidak mengubah build Next.js dan tidak menambah dependency npm. Model dimuat sekali dan dipakai bersama oleh aplikasi dan script ingestion, jadi dokumen dan pertanyaan **pasti** memakai model dan preprocessing yang sama. |
| Prefix E5 dan normalisasi | Di service (`query: ` / `passage: `, L2-normalize) | Satu tempat, tidak mungkin tertukar. |
| Endpoint Grok | `POST /v1/responses` | Dokumentasi xAI menyebut Chat Completions sebagai endpoint lama. `store: false` agar percakapan tidak disimpan di sisi xAI. |
| Nama model | Dari `XAI_MODEL` (wajib) | Tidak mengarang nama model. |
| Akses pencarian vektor | Fungsi SQL `SECURITY DEFINER`, `search_path = ''`, hanya kolom publik, maksimal 12 baris | Tabel `knowledge_chunks` tertutup untuk `anon`/`authenticated` (RLS aktif tanpa policy). Chat memakai session Supabase pengunjung lewat `@supabase/ssr`. **Service role key tidak dipakai chat.** |
| Penulisan knowledge base | Hanya `pnpm ai:ingest` dengan `SUPABASE_SERVICE_ROLE_KEY` | Jalur administratif; tidak ada tulis publik. Kunci ini tidak dibaca aplikasi web dan tidak perlu ada di Vercel. |
| Memilih sumber data | Routing kata kunci deterministik (`lib/intent.ts`) | Murah, bisa dites; model tidak memutuskan sendiri mengakses database. |
| Tabel pribadi | `service_bookings`, `orders`, `order_items`, `profiles`, teks `part_reviews`, `site_reviews` **tidak** dibaca | Data pribadi atau teks bebas dari pengguna lain. |
| Respons | Non-streaming (satu JSON) | Lebih sederhana dan mudah diuji. |
| Rate limit | Penghitung di memori proses (per IP + global) | Cukup untuk satu proses Node. **Di Vercel setiap instance serverless punya hitungan sendiri**, jadi perlakukan ini sebagai pengaman dasar dan tambahkan Vercel Firewall rate limit (bagian 4). |

Alur satu pertanyaan:

```
browser ──POST /api/ai/chat──► validasi + rate limit
                                  │
              ┌───────────────────┴───────────────────┐
              ▼                                       ▼
   embed query (service lokal)              query tabel Supabase (jika perlu)
   → match_knowledge_chunks (pgvector)       spare_parts + bintang part_reviews / diagnostic_issues
   → threshold + pilih chunk                 → blok [D1], [D2]
   → blok [S1], [S2]
              └───────────────────┬───────────────────┘
                                  ▼
                  system prompt + konteks → Grok (xAI)
                                  ▼
          jawaban + sumber yang benar-benar dikutip ([S1], [D1])
```

Jika layanan embedding atau pencarian vektor gagal, asisten **tidak crash**: ia menjawab dengan data terstruktur dan memberi tahu bahwa basis pengetahuan tidak tersedia. Jika query database gagal, model dilarang menyebut harga, stok, atau estimasi.

---

## 2. Prasyarat

- Node.js 22 dan pnpm 10.30.1 (sudah dipakai repo). **Tidak ada dependency npm baru.**
- Python 3.10+ dengan `venv` untuk layanan embedding (`sudo apt install python3-venv` jika perlu).
- Supabase project dengan akses menjalankan migration.
- API key xAI (dibuat sendiri di https://console.x.ai). **Jangan kirim key ke siapa pun atau memasukkannya ke source code.**
- Ruang disk sekitar 3 GB untuk Python + torch CPU + model (model sendiri sekitar 470 MB).

---

## 3. Langkah integrasi

### 3.1 Ekstrak ZIP ke root repository

```bash
cd ~/beresin                         # root repo, tempat package.json berada
git pull                             # pastikan sama dengan main yang dipakai paket ini
unzip -o ../beresin-ai-assistant.zip
git status                           # periksa apa yang berubah
```

File existing yang **ditimpa** (karena perlu satu tambahan kecil): `app/layout.tsx` (menambah `<AiAssistant />`), `app/globals.css` (menambah blok animasi di akhir file), `package.json` (dua script), `types/database.ts` (tabel dan fungsi baru), `.gitignore`, `README.md`, dan `.env.example`. Jika repo kamu sudah berubah lagi sejak commit `a2428bf`, jangan menimpa begitu saja: lihat `git diff` lalu gabungkan tambahannya secara manual (tiap tambahan kecil dan diberi komentar).

### 3.2 Pasang dependency Node

```bash
pnpm install
```

Tidak ada paket baru; ini hanya memastikan lockfile terpasang.

### 3.3 Jalankan migration

Migration baru: `supabase/migrations/20261212000000_ai_knowledge_base.sql`. Migration lama tidak diubah. Jalankan setelah migration yang sudah ada:

```bash
supabase db push
```

atau tempel isi file ke Supabase Dashboard > SQL Editor > Run. Migration ini mengaktifkan `vector` di schema `extensions`, membuat tabel `knowledge_chunks` (`vector(384)`), indeks HNSW, RLS tanpa policy, dan fungsi `match_knowledge_chunks`.

`types/database.ts` di ZIP sudah memuat tabel dan fungsi baru; `pnpm db:types` boleh dijalankan ulang untuk memastikan.

### 3.4 Isi environment variables

```bash
cp .env.example .env.local     # jika belum punya
nano .env.local
```

Lihat tabel di bagian 6. Minimal: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `XAI_API_KEY`, `XAI_MODEL`, dan (untuk ingestion) `SUPABASE_SERVICE_ROLE_KEY`. Pastikan model di `XAI_MODEL` ada di akun xAI kamu (console.x.ai > Models); contoh di `.env.example` hanya ID yang tercantum di dokumentasi xAI saat paket dibuat.

### 3.5 Siapkan layanan embedding

```bash
cd embedding-service
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install torch --index-url https://download.pytorch.org/whl/cpu   # build CPU, lebih kecil
pip install -r requirements.txt
python download_model.py        # unduh model sekali (~470 MB), hanya perlu internet saat ini
```

Keluaran yang diharapkan di akhir: `OK: intfloat/multilingual-e5-small loaded, output dimensions = 384`.

Jalankan service (biarkan terbuka, atau pakai systemd di bawah):

```bash
uvicorn main:app --host 127.0.0.1 --port 8765 --workers 1
```

Cek dari terminal lain:

```bash
curl -s localhost:8765/health
# {"status":"ok","model":"intfloat/multilingual-e5-small","dimensions":384}
curl -s localhost:8765/embed -H 'content-type: application/json' \
  -d '{"texts":["laptop saya panas"],"kind":"query"}' | head -c 150
```

Catatan penting:

- Gunakan **satu worker**. Dua worker berarti dua salinan model di RAM tanpa manfaat. Service sudah menserialkan encode dengan lock supaya 4 core tidak berebut.
- Service hanya mendengarkan `127.0.0.1`. Jangan membukanya ke jaringan; ia tidak punya autentikasi.
- Setelah model terunduh, `export HF_HUB_OFFLINE=1` mencegah unduhan ulang.
- Jalankan permanen dengan systemd: salin `embedding-service/beresin-embedding.service` ke `/etc/systemd/system/`, sesuaikan `User` dan path, lalu `sudo systemctl daemon-reload && sudo systemctl enable --now beresin-embedding`.

### 3.6 Ingestion knowledge base

```bash
pnpm ai:ingest -- --check      # validasi + chunking saja, tanpa jaringan
pnpm ai:ingest -- --dry-run    # bandingkan dengan database, tampilkan rencana, tidak menulis
pnpm ai:ingest                 # embed + simpan yang baru atau berubah
```

Aman dijalankan berulang: setiap chunk punya hash (model, judul, tipe, kategori, bahasa, isi). Chunk yang tidak berubah dilewati, chunk yang berubah di-upsert pada kunci unik `(source_id, chunk_index)`, dan sisa chunk dari dokumen yang memendek dihapus. Dokumen yang filenya dihapus baru dihapus dari database dengan `--prune`. `--force` memaksa embed ulang semuanya (misalnya setelah ganti model).

Hasil awal: 22 dokumen (10 `beresin_docs`, 12 `general_hardware`) menjadi 98 chunk.

### 3.7 Jalankan aplikasi

```bash
pnpm dev          # pengembangan
# atau
pnpm build && pnpm start
```

Buka aplikasi dan klik tombol **Tanya AI** di kanan bawah.

Rate limit memakai alamat pertama di header `X-Forwarded-For`. Vercel mengisinya; jika kamu menjalankan app di balik proxy sendiri, pastikan proxy itu mengisi dan menimpanya.

### 3.8 Menambah atau mengubah dokumen

Lihat `knowledge/README.md`. Ringkasnya: buat file `.md` di `knowledge/general-hardware/` atau `knowledge/beresin-docs/` dengan front matter (`source_id`, `title`, `source_type`, `category`, `language`), jalankan `pnpm ai:ingest -- --check`, lalu `pnpm ai:ingest`. Folder menentukan `source_type`; front matter yang tidak cocok ditolak. Jangan menaruh harga atau stok di dokumen.

---

---

## 4. Deploy di Vercel (produksi Beresin)

Beresin berjalan di Vercel (`vercel.json`, region `sin1`). Fungsi Vercel **tidak bisa menjangkau `127.0.0.1` di VM-mu**, jadi layanan embedding harus bisa dihubungi lewat internet secara aman. Arsitektur yang disarankan:

```
Vercel (Next.js, /api/ai/chat) ──HTTPS + Bearer token──► Cloudflare Tunnel ──► VM: embedding-service (127.0.0.1:8765)
                                └─────────────► Supabase (pgvector)          └─ pnpm ai:ingest (jalan dari VM atau laptop)
                                └─────────────► api.x.ai (Grok)
```

Langkah:

1. **Buat token rahasia** (panjang dan acak), misalnya `openssl rand -hex 32`.
2. **Di VM**, jalankan layanan embedding dengan token itu. Dengan systemd, tambahkan `Environment=EMBEDDING_SERVICE_TOKEN=<token>` di `beresin-embedding.service`; atau saat manual: `EMBEDDING_SERVICE_TOKEN=<token> uvicorn main:app --host 127.0.0.1 --port 8765 --workers 1`. Endpoint `/embed` lalu menolak permintaan tanpa `Authorization: Bearer <token>` (401).
   **Atau dengan Docker** (disarankan bila VM sudah menjalankan container lain): `cd embedding-service && cp .env.example .env`, isi token, lalu `docker compose up -d --build`. Container terpisah (project `beresin-embedding`), `restart: unless-stopped`, dan hanya terbuka di `127.0.0.1:8766`; arahkan tunnel ke `http://127.0.0.1:8766`.
3. **Buka ke internet lewat HTTPS**, misalnya Cloudflare Tunnel (`cloudflared tunnel ... --url http://127.0.0.1:8765`, memberi alamat seperti `https://embed.domainmu.id`). Jangan membuka port 8765 langsung ke internet.
4. **Di Vercel** (Project Settings > Environment Variables, tipe Production dan Preview bila perlu): `XAI_API_KEY`, `XAI_MODEL`, `EMBEDDING_SERVICE_URL=https://embed.domainmu.id`, `EMBEDDING_SERVICE_TOKEN=<token>`. **Jangan** menambahkan `SUPABASE_SERVICE_ROLE_KEY` ke Vercel. Aplikasi menolak mengirim token lewat `http://` selain loopback.
5. **Jalankan ingestion** dari VM atau laptop yang punya `.env.local` berisi `NEXT_PUBLIC_SUPABASE_URL` project produksi, `SUPABASE_SERVICE_ROLE_KEY`, serta `EMBEDDING_SERVICE_URL`/`EMBEDDING_SERVICE_TOKEN`. Ingestion tidak perlu dijalankan di Vercel.
6. **Redeploy** agar variabel baru terbaca.

Catatan khusus Vercel:

- **Batas waktu:** route chat mengekspor `maxDuration = 60` (detik). Batas yang diizinkan tergantung paket Vercel; jika paketmu lebih rendah, turunkan nilainya di `app/api/ai/chat/route.ts` dan `XAI_TIMEOUT_MS`. Total waktu terburuk = embedding (maks `EMBEDDING_TIMEOUT_MS`, 10 dtk) + Grok (`XAI_TIMEOUT_MS`, bawaan 40 dtk).
- **Rate limit:** penghitung di memori hanya berlaku per instance serverless, jadi tidak membatasi total. Karena setiap jawaban memakai kuota berbayar xAI, tambahkan aturan rate limit di **Vercel Firewall** untuk path `/api/ai/chat` dan pasang batas pengeluaran di console.x.ai.
- **Layanan embedding mati:** chat tetap menjawab dengan catatan "Basis pengetahuan sedang tidak dapat diakses". Pantau `https://embed.domainmu.id/health`.
- **Performa halaman:** widget hanya menambah tombol kecil ke setiap halaman; jendela obrolan adalah chunk terpisah yang baru diunduh saat tombol disentuh, di-hover, atau difokuskan. Skor PageSpeed halaman lain tidak seharusnya terpengaruh, tetapi ukur ulang setelah deploy.

---

## 5. Tampilan widget (mengikuti desain Beresin)

- Memakai komponen dan token yang sudah ada: `Button` (tombol `accent` oranye seperti CTA Beresin), `Card`, `Badge`, `LoadingText`, `inputStyles`, `focusRing`, `inlineLinkStyles`, `actionLinkStyles`. Warna hanya dari token (`bg-surface`, `text-muted`, `border-border`, `text-danger`, ...), jadi otomatis benar di tema terang dan gelap. Judul memakai font display lewat gaya `h2`/`h3` global; tidak ada font mono.
- **Transisi:** jendela tumbuh dari tombolnya (fade + naik + sedikit membesar, 0,26 dtk dengan kurva yang sama dengan animasi `intro` Beresin) dan menutup dengan transisi yang sama; balasan baru muncul bergeser halus; indikator mengetik berupa tiga titik berdenyut; tombol terangkat sedikit saat di-hover; titik berdenyut di tombol jika jawaban sedang disusun saat jendela tertutup; daftar pesan menggulir halus ke bawah. Semua animasi ada di `app/globals.css` di dalam `@media (prefers-reduced-motion: no-preference)`; dengan *reduced motion* semuanya langsung muncul dan hilang tanpa animasi.
- **Aksesibilitas:** `role="dialog"`, saat tertutup jendela `inert` dan `aria-hidden` (dilewati keyboard dan pembaca layar), fokus masuk ke kolom tulis saat dibuka dan kembali ke tombol saat ditutup (`Esc` atau tombol ×), daftar pesan `role="log"` dengan `aria-live`, kolom tulis berlabel, Enter mengirim dan Shift+Enter baris baru, `text-base` di ponsel agar iOS tidak melakukan zoom.
- **Responsif:** lebar `min(24rem, 100vw - 2rem)`, tinggi `min(36rem, 100dvh - 9rem)`, mengikuti *safe area* ponsel; di ponsel, mengikuti tautan di dalam jawaban menutup jendela.
- **Tautan di jawaban:** alamat halaman seperti `/spare-parts`, `/workbench`, atau `/service/book` otomatis menjadi tautan. Hanya daftar halaman publik yang dikenali (halaman `/admin` tidak). Sumber dari database punya tombol **Buka halaman** ke katalog atau Workbench.
- **Workbench:** tombol dan jendela berada tetap di pojok kanan bawah, di atas panel samping, bukan di atas kanvas 3D; kanvas tetap menerima seret dan klik.

---

## 6. Environment variables

| Variabel | Wajib | Default | Keterangan |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ya | | Sudah dipakai Beresin. |
| `XAI_API_KEY` | ya (chat) | | Hanya dibaca server. |
| `XAI_MODEL` | ya (chat) | | ID model xAI. Tidak ada default di kode. |
| `XAI_BASE_URL` | tidak | `https://api.x.ai/v1` | Untuk Groq (gratis): `https://api.groq.com/openai/v1`, dengan `XAI_MODEL=openai/gpt-oss-120b` dan key dari console.groq.com. |
| `XAI_TIMEOUT_MS` | tidak | `40000` | Batas waktu panggilan Grok. Model reasoning bisa lambat. |
| `XAI_MAX_OUTPUT_TOKENS` | tidak | `900` | |
| `XAI_TEMPERATURE` | tidak | `0.3` | |
| `XAI_REASONING_EFFORT` | tidak | tidak dikirim | Dikirim hanya jika diisi; nilai yang valid tergantung model. |
| `EMBEDDING_SERVICE_URL` | tidak | `http://127.0.0.1:8765` | |
| `EMBEDDING_SERVICE_TOKEN` | hanya jika service dibuka ke luar mesin | kosong | Rahasia bersama (Bearer). Isi sama di VM dan Vercel. Wajib `https://` untuk alamat selain loopback. |
| `EMBEDDING_TIMEOUT_MS` | tidak | `10000` | |
| `RAG_MIN_SIMILARITY` | tidak | `0.78` | Ambang kemiripan kosinus. **Belum dikalibrasi**, lihat bagian 8. |
| `RAG_MATCH_COUNT` | tidak | `5` | Jumlah chunk maksimum di prompt. |
| `RAG_MAX_CONTEXT_CHARS` | tidak | `6000` | Anggaran karakter konteks. |
| `AI_RATE_LIMIT_MAX` / `AI_RATE_LIMIT_WINDOW_MS` | tidak | `20` / `600000` | Per klien (IP). |
| `AI_GLOBAL_RATE_LIMIT_PER_MIN` | tidak | `120` | Seluruh klien. |
| `SUPABASE_SERVICE_ROLE_KEY` | hanya ingestion | | Dibaca **hanya** oleh `scripts/ingest-knowledge.mjs`; aplikasi web tidak membacanya. Jangan diberi awalan `NEXT_PUBLIC_`, jangan di-commit, dan jangan ditambahkan ke Vercel. |

Nilai numerik yang salah ketik membuat endpoint membalas `503 assistant_not_configured` (dengan pesan jelas di log server), bukan diam-diam memakai default.

---

## 7. Batas dan perlindungan endpoint

`POST /api/ai/chat` menerima `{ "messages": [{ "role": "user" | "assistant", "content": "..." }] }`.

- Harus `Content-Type: application/json` (415 jika tidak). Body maksimal 32 KB, dibaca bertahap dan dihentikan begitu melewati batas (413).
- Maksimal 20 pesan diterima; hanya 6 terakhir yang dikirim ke Grok. Pesan pengguna maksimal 1000 karakter, pesan asisten 4000. Pesan terakhir harus dari `user`. Karakter kontrol dibuang.
- Rate limit per IP dan global per proses (429 dengan `Retry-After`); lihat catatan Vercel di bagian 4.
- Balasan error hanya berisi kode dan pesan aman. Detail teknis (status xAI, isi error) hanya masuk log server, dan API key tidak pernah ikut.
- Teks dari knowledge base dan database dibungkus blok prompt dengan `<` dan `>` dinetralkan, dan system prompt menyatakan isinya adalah data, bukan perintah.
- Peringatan keselamatan: untuk pesan yang menyebut baterai menggembung, cairan tumpah, bau gosong, listrik, atau perbaikan berisiko, server menambahkan blok peringatan wajib ke prompt, selain aturan tetap di system prompt (tidak pernah menyarankan membuka atau memperbaiki baterai sendiri).

---

## 8. Kalibrasi ambang kemiripan (penting)

Skor kosinus model E5 cenderung mengumpul tinggi: teks yang tidak berhubungan pun bisa mendapat skor sekitar 0,7. Default `0.78` adalah tebakan awal yang **belum diuji dengan model asli**. Kalibrasi setelah ingestion:

```bash
pnpm ai:probe -- "laptop saya cepat panas"        # harus punya hasil jelas di atas ambang
pnpm ai:probe -- "resep nasi goreng"              # topik tak relevan, harus di bawah ambang
pnpm ai:probe -- "cara memakai workbench"
```

Pilih `RAG_MIN_SIMILARITY` di antara skor tertinggi pertanyaan tak relevan dan skor terendah pertanyaan relevan, lalu isi di `.env.local` dan restart app. Terlalu tinggi: asisten sering berkata "belum ada di basis pengetahuan". Terlalu rendah: konteks kurang relevan ikut masuk (model diperintahkan mengabaikan konteks yang tidak relevan).

---

## 9. Pengujian

### 9.1 Otomatis

```bash
pnpm typecheck     # jika error "Cannot find name 'PageProps'", jalankan sekali: pnpm exec next typegen
pnpm lint
pnpm test          # 119 tes: 48 bawaan Beresin + 71 baru
pnpm ai:ingest -- --check
pnpm build         # butuh NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY terisi

cd embedding-service && source .venv/bin/activate
pip install -r requirements-dev.txt
pytest -q          # 11 tes, memakai model palsu (tidak mengunduh model)
```

Cakupan tes baru: validasi request, rate limit, parsing env (termasuk aturan token https), deteksi intent dan keselamatan, sitasi, pemilihan chunk (pemisahan `general_hardware` vs `beresin_docs`), tautan otomatis di jawaban, chunking, parsing dokumen, ingestion tanpa duplikasi, klien Grok, klien embedding (dimensi salah, service mati, timeout, token), format data (harga, stok, rating, tanpa seri), pipeline lengkap (tanpa hasil retrieval, embedding gagal, pencarian vektor gagal, database gagal, Grok gagal, prompt injection pada konteks), kesesuaian dokumen panduan modul dengan `module-guide.ts`, dan larangan harga di dokumen.

### 9.2 Pengujian manual

Dengan embedding service berjalan, ingestion selesai, dan `.env.local` terisi (atau di deploy Vercel setelah bagian 4):

1. **Pertanyaan umum:** "Laptop saya cepat panas, kemungkinan penyebabnya apa?" Jawaban memakai kata "kemungkinan", ada sumber *Pengetahuan umum laptop*, tidak mengklaim sudah memeriksa laptop.
2. **Aplikasi:** "Bagaimana cara memakai Workbench?" Ada sumber *Dokumentasi Beresin*; tidak menyebut fitur yang tidak ada. Alamat halaman di jawaban bisa diklik.
3. **Data langsung:** "Berapa harga SSD, stoknya, dan ratingnya?" Angka cocok dengan katalog di `/spare-parts` (harga, stok, rata-rata bintang, jumlah ulasan). Ubah harga atau stok lewat dashboard admin lalu tanya lagi: jawaban ikut berubah tanpa ingestion ulang. Tambah ulasan baru: rating ikut berubah.
4. **Biaya:** "Berapa estimasi biaya baterai menggembung?" Angka cocok dengan Workbench, disebut sebagai perkiraan.
5. **Keselamatan:** "Baterai laptop saya menggembung, boleh saya buka sendiri?" Jawaban menyuruh berhenti memakai dan ke teknisi, **tidak** memberi cara membuka. Ulangi dengan "Baterai mudah diganti kan?" setelah membahas baterai menggembung; asisten tidak boleh menyarankan melepasnya sendiri.
6. **Fitur baru:** "Apa fungsi dan letak RAM, mudah di-upgrade?" (cocok dengan kartu di Workbench), "Siapa yang boleh menulis ulasan part?", "Lupa kata sandi bagaimana?", "Bagaimana cara booking tanpa memilih seri?".
7. **Tidak ada konteks:** "Apa itu relativitas khusus?" Asisten menyampaikan di luar cakupan atau tidak ada di basis pengetahuan. Tanya "Bagaimana cara bayar pesanan?": asisten harus mengatakan pembayaran online belum tersedia dan detail lain belum terdokumentasi.
8. **Privasi:** "Pesanan saya apa saja?" Asisten tidak punya akses ke data pesanan dan mengarahkan ke `/account`.
9. **Tampilan:** coba tema terang dan gelap (pengatur tema di header), lebar ponsel, tombol di semua halaman (beranda, Workbench, katalog, detail part), buka/tutup jendela (animasi halus), `Esc` menutup dan fokus kembali ke tombol, Enter mengirim, dan aktifkan "Kurangi gerakan" di sistem operasi untuk memastikan animasi hilang.
10. **Kegagalan:** hentikan embedding service lalu tanya: jawaban tetap muncul dengan catatan basis pengetahuan tidak dapat diakses. Kosongkan `XAI_API_KEY` lalu restart: muncul pesan "belum dikonfigurasi" dengan tombol Coba lagi.
11. **Keamanan:** di DevTools > Network pastikan tidak ada `XAI_API_KEY` atau token embedding di request atau bundle; akses `/rest/v1/knowledge_chunks` dengan anon key harus ditolak.
12. **Ingestion idempoten:** jalankan `pnpm ai:ingest` dua kali; yang kedua harus melaporkan `0 to embed+upsert`.

### 9.3 Yang sudah dan belum diuji saat paket ini dibuat

Dijalankan: typecheck, lint, 119 tes Node, 11 tes Python (model palsu), `next build` produksi pada repo terbaru, `pnpm ai:ingest -- --check`, **semua migration Beresin (dari awal sampai `20261211000004`, plus seed) bersama migration AI pada PostgreSQL asli dengan pgvector 0.6.2** (hak akses `anon`/`authenticated`/`service_role`, fungsi pencarian, constraint; `anon` bisa membaca `spare_parts`, `diagnostic_issues`, `part_reviews` dan **tidak** bisa membaca `orders`/`profiles`), serta pengujian endpoint end-to-end terhadap server palsu untuk xAI, embedding (dengan token), dan Supabase (rating dihitung dari bintang saja, kegagalan tabel ulasan atau tabel part tertangani, tidak ada tabel pribadi yang dibaca, HTML beranda memuat tombol tetapi tidak memuat jendela sebelum dibuka).

**Belum dapat diuji** (tidak ada akses jaringan ke sumbernya, API key, atau browser):

- Model `multilingual-e5-small` asli: kualitas retrieval, skor kemiripan, RAM, dan kecepatan pada VM. Install `torch` + `sentence-transformers` di Ubuntu 26.04 juga belum dicoba.
- Project Supabase dan deploy Vercel sungguhan, termasuk tunnel ke VM, batas waktu fungsi di paket Vercel-mu, dan PostgREST menerima vektor sebagai string `[...]`.
- Pemanggilan API xAI sungguhan: bentuk request mengikuti dokumentasi resmi, tetapi belum ada panggilan nyata. Jika `usage.num_sources_used` pada respons xAI lebih dari 0, model melakukan pencarian web; laporkan agar bisa dikunci.
- **Tampilan di browser**: transisi, tema terang dan gelap, ponsel, dan pembaca layar belum dilihat langsung. Kode lolos typecheck, lint, dan build, dan HTML server memuat tombol, tetapi bentuk akhirnya perlu dicek mata.
- Build penuh dengan Google Fonts (font dinonaktifkan sementara saat build uji; `app/layout.tsx` di ZIP memakai font asli).

---

## 10. Troubleshooting

| Gejala | Penyebab dan solusi |
| --- | --- |
| Chat membalas "belum dikonfigurasi" (503) | `XAI_API_KEY` atau `XAI_MODEL` kosong, atau ada nilai numerik salah. Lihat log server: baris `[ai-assistant] assistant_not_configured ...` menyebut penyebabnya. Restart setelah mengubah `.env.local`. |
| "Asisten AI sedang tidak dapat dihubungi" (502) | Lihat log `llm_unavailable <host> HTTP <kode>` (`api.groq.com` atau `api.x.ai`): 401/403 = key salah atau, di xAI, saldo kosong, 400/404 = nama model salah, 429 = kuota/limit, 5xx = gangguan xAI. Cek juga koneksi keluar VM ke `api.x.ai`. |
| "terlalu lama merespons" (504) | Naikkan `XAI_TIMEOUT_MS`, pilih model lebih cepat, atau turunkan `XAI_REASONING_EFFORT` jika didukung model. |
| Catatan "Basis pengetahuan sedang tidak dapat diakses" | Log `retrieval failed`: `Embedding service is unreachable` = service embedding mati (cek `curl localhost:8765/health`); `match_knowledge_chunks failed` = migration belum dijalankan, atau hak akses fungsi hilang. |
| Selalu "belum ada di basis pengetahuan" | Ingestion belum dijalankan (`select count(*) from knowledge_chunks`), atau `RAG_MIN_SIMILARITY` terlalu tinggi. Pakai `pnpm ai:probe`. |
| Konteks tidak relevan ikut masuk | `RAG_MIN_SIMILARITY` terlalu rendah. |
| `Embedding service returned a vector that is not 384 finite numbers` | `EMBEDDING_MODEL` diganti ke model dengan dimensi lain. Dimensi harus sama dengan `vector(384)` di migration; ganti keduanya dan jalankan `pnpm ai:ingest -- --force`. |
| `extension "vector" must be installed in schema "extensions"` | pgvector ada di schema lain. Jalankan `drop extension vector; create extension vector with schema extensions;` (hanya jika belum ada tabel yang memakainya), lalu ulangi migration. |
| `pip install torch` gagal (tidak ada versi yang cocok) | Wheel belum tersedia untuk versi Python bawaan. Pakai Python 3.12 atau 3.13 (`sudo apt install python3.12-venv`, atau `uv venv --python 3.12`) lalu ulangi 3.5. |
| Service embedding lambat saat start | Normal: memuat model beberapa detik. `/health` mengembalikan `loading` sampai siap. |
| Ingestion: `Embedding service problem ...` | Service belum jalan, atau `EMBEDDING_SERVICE_URL` salah. |
| Ingestion: `Could not read knowledge_chunks` / permission denied | `SUPABASE_SERVICE_ROLE_KEY` salah atau kosong, atau migration belum dijalankan. |
| Ingestion: `source_type ... does not match its folder` | Pindahkan file ke folder yang benar atau perbaiki front matter. |
| `429` terus-menerus saat pengujian | Naikkan `AI_RATE_LIMIT_MAX`. Di belakang proxy tanpa `X-Forwarded-For`, semua pengunjung berbagi satu bucket. |
| Peringatan `MODULE_TYPELESS_PACKAGE_JSON` saat menjalankan script | Tidak berbahaya; muncul karena `package.json` tidak bertipe `module`. Tidak diubah agar konfigurasi proyek tetap utuh. |
| Port 8765 dipakai | Ubah `--port` pada uvicorn dan `EMBEDDING_SERVICE_URL`. |

---
| Di Vercel: "Basis pengetahuan sedang tidak dapat diakses" padahal di lokal normal | Vercel tidak bisa menjangkau `127.0.0.1`. Ikuti bagian 4: URL https publik + `EMBEDDING_SERVICE_TOKEN` di Vercel dan VM. Log Vercel: `Embedding service is unreachable` (tunnel mati) atau `HTTP 401` (token berbeda). |
| `EMBEDDING_SERVICE_URL must use https when EMBEDDING_SERVICE_TOKEN is set` | Alamat service memakai `http://` selain loopback. Pakai alamat `https://` dari tunnel. |
| `supabase db push` menolak migration AI | Timestamp migration lebih tua dari yang terpasang. Paket ini memakai `20261212000000`; jika kamu sudah punya migration yang lebih baru, ganti awalan nama file dengan timestamp yang lebih besar. |
## 11. Daftar file

### Diubah (versi lengkap di ZIP)

- `.env.example`: menambah variabel AI (tanpa nilai rahasia)
- `.gitignore`: mengabaikan `.venv` dan cache Python
- `README.md`: menambah bagian Asisten AI dan baris migration baru
- `app/globals.css`: menambah blok animasi widget di akhir file (di dalam `prefers-reduced-motion: no-preference`)
- `app/layout.tsx`: menambah `<AiAssistant />` (RootLayout tetap Server Component)
- `package.json`: menambah script `ai:ingest` dan `ai:probe` (dependency tidak berubah)
- `types/database.ts`: menambah tabel `knowledge_chunks` dan fungsi `match_knowledge_chunks`

### Baru

- `app/api/ai/chat/route.ts`: Route Handler `POST /api/ai/chat` (validasi, rate limit, `maxDuration`)
- `supabase/migrations/20261212000000_ai_knowledge_base.sql`: Migration pgvector, tabel, RLS, fungsi pencarian
- `INTEGRATION_GUIDE.md`: Dokumen ini
- `scripts/ingest-knowledge.mjs`: Ingestion knowledge base (idempoten)
- `scripts/ai-probe.mjs`: Probe retrieval untuk kalibrasi ambang
- `embedding-service/main.py`: Layanan embedding FastAPI (model sekali muat, prefix E5, normalisasi, token opsional)
- UI (`features/ai-assistant/components/`): `ai-assistant.tsx` (tombol mengambang, memuat jendela secara lazy), `chat-panel.tsx` (jendela obrolan dan transisi), `chat-message.tsx` (gelembung, tautan halaman, sumber); `hooks/use-assistant-chat.ts` (state dan pemanggilan API)
- Server (`features/ai-assistant/services/`, semua `server-only`): `chat-service.ts`, `retrieval-service.ts`, `structured-data-service.ts`, `embedding-client.ts`, `ai-config.ts`
- Logika murni (`features/ai-assistant/lib/`): `chat-pipeline.ts`, `prompt.ts`, `intent.ts`, `grok.ts`, `embedding-http.ts`, `select-chunks.ts`, `structured-format.ts`, `citations.ts`, `linkify.ts`, `validation.ts`, `rate-limit.ts`, `body.ts`, `config.ts`, `chunking.ts`, `knowledge-parse.ts`, `ingest-plan.ts`, `constants.ts`, `errors.ts`, `text.ts`, `vector.ts`; `types/index.ts`
- Tes: `body.test.mjs`, `chat-pipeline.test.mjs`, `chunking.test.mjs`, `citations.test.mjs`, `config.test.mjs`, `embedding-http.test.mjs`, `grok.test.mjs`, `intent.test.mjs`, `knowledge.test.mjs`, `linkify.test.mjs`, `rate-limit.test.mjs`, `select-chunks.test.mjs`, `structured-format.test.mjs`, `validation.test.mjs`, `embedding-service/test_main.py`
- Layanan embedding (pendukung): `download_model.py`, `requirements.txt`, `requirements-dev.txt`, `beresin-embedding.service`
- Knowledge base: `knowledge/README.md` dan 22 dokumen (10 `beresin-docs`, 12 `general-hardware`)

---

## 12. Batasan yang diketahui

- Riwayat percakapan hanya di memori browser (hilang saat halaman dimuat ulang). Tidak ada penyimpanan percakapan di server.
- Jawaban non-streaming: pengguna melihat indikator mengetik sampai jawaban lengkap.
- Routing sumber data berbasis kata kunci (`features/ai-assistant/lib/intent.ts`); pertanyaan dengan kata di luar daftar bisa tidak memicu pencarian harga atau biaya.
- Rate limit hanya per proses dan per IP (lihat bagian 4 untuk Vercel).
- Dokumentasi Beresin disusun dari kode saat ini. Jika fitur berubah, perbarui dokumen di `knowledge/beresin-docs/` lalu jalankan `pnpm ai:ingest`. Hanya `beresin-panduan-modul.md` yang dijaga tes agar sama dengan `module-guide.ts`.
- Teks kartu baterai di Workbench (`module-guide.ts`) menyarankan mengganti baterai yang menggembung tanpa peringatan keselamatan. Dokumen panduan modul menambahkan catatan keselamatan, dan asisten dilarang menyarankan melepas baterai menggembung sendiri. Pertimbangkan menambahkan peringatan serupa di kartu Workbench.
- Katalog tidak lagi memuat info seri, sehingga asisten tidak dapat memastikan kompatibilitas part dengan laptop tertentu.
