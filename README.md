# PinoutLab — Rangkai

Situs belajar mikrokontroler (ESP32, Arduino, AVR, Raspberry Pi) berbahasa Indonesia. Gambar board dan rangkaian dibuat dari data pin (`src/boards`, `src/parts`), sehingga gambar dan tabel sambungan tidak bisa saling berbeda.

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm install` | Pasang dependensi (Node 22, lihat `.nvmrc`) |
| `npm run dev` | Server pengembangan di http://localhost:4321 |
| `npm test` | Tes unit (Vitest) |
| `npm run e2e` | Tes end-to-end (Playwright: build, preview, lalu tes di 1440px dan 375px) |
| `npm run check` | Pemeriksaan tipe Astro + TypeScript |
| `npm run build` | Build statis ke `dist/` (menyalin Pyodide ke `public/pyodide/` lebih dulu) |
| `npm run precompile` | Mengompilasi kode bawaan semua proyek ke `public/compiled/` (butuh toolchain, lihat di bawah) |

Kalau Playwright tidak menemukan browsernya, jalankan `npx playwright install chromium`, atau arahkan ke Chromium lokal:

```bash
CHROMIUM_PATH=/path/ke/chrome npm run e2e
```

Tes terhadap situs yang sudah online:

```bash
BASE_URL=https://alamat-situs.pages.dev npm run e2e -- tests/e2e/home.spec.ts
```

## Struktur

- `src/geometry` — tipe data pin (satuan mm, pitch 2.54 mm, skala gambar 10 px/mm)
- `src/boards`, `src/parts` — data pin tiap board/komponen, masing-masing dengan field `source`
- `src/art` — gambar tiap part (tanpa pin); `src/render/PartView.tsx` menambahkan pin dari data
- `src/circuit` — model rangkaian, validasi pin, teks tabel sambungan
- `src/content/projects/<slug>/` — satu proyek: `project.json`, `circuit.json`, `notes.json`, file kode
- `src/lib/loadProject.ts` — memuat dan memvalidasi proyek; build gagal bila ada pin yang salah

- `src/sim` — mesin simulasi: netlist dan level sinyal, model komponen, runtime ESP32 (WebAssembly), AVR (avr8js), Raspberry Pi (Pyodide), dan worker
- `src/simulator` — halaman `/simulator/`: papan kerja, editor, panel Serial/HP/Telegram, klien server kompilasi
- `compiler/` — server kompilasi untuk kode yang diubah pengguna (Docker)

## Simulator

Halaman `/simulator/?proyek=<slug>` memuat rangkaian dan kode proyek. Simulasi berjalan di Web Worker dan butuh `SharedArrayBuffer`, jadi situs dikirim dengan header `Cross-Origin-Opener-Policy: same-origin` dan `Cross-Origin-Embedder-Policy: require-corp` (lihat `astro.config.mjs` dan `public/_headers`). Daftar API yang didukung ada di `/simulator/dukungan/` (`src/simulator/support.ts`).

Dari mana program berasal:
1. Kode bawaan proyek: file di `public/compiled/` hasil `npm run precompile`. Tes gagal dengan pesan "jalankan npm run precompile" bila file itu usang.
2. Kode yang diubah: cache IndexedDB di browser, atau dikirim ke server kompilasi.
3. Raspberry Pi: Python dijalankan langsung di browser, tanpa server.

### Server kompilasi

Alamat server diatur lewat variabel build `PUBLIC_COMPILE_URL`, misalnya `https://rangkai-compiler.onrender.com`. Tanpa variabel ini, kode bawaan tetap jalan dan kode yang diubah memberi pesan bahwa server belum diatur.

Menjalankan server di komputer sendiri (butuh Docker):

```bash
docker build -t rangkai-compiler compiler
```

```bash
docker run --rm -p 7860:7860 -e ALLOW_ORIGIN=http://localhost:4321 rangkai-compiler
```

```bash
PUBLIC_COMPILE_URL=http://localhost:7860 npm run dev
```

Deploy gratis di Render:
1. Di dashboard Render: **New → Web Service**, sambungkan repo ini.
2. Isi **Root Directory** = `compiler`, **Language** = Docker, **Instance Type** = Free, dan **Health Check Path** = `/health`.
3. Setelah situs online, tambahkan environment variable `ALLOW_ORIGIN` berisi alamat situs, misalnya `https://rangkai.pages.dev` (tanpa garis miring di akhir).
4. Isi `PUBLIC_COMPILE_URL` di Cloudflare Pages dengan alamat layanan Render, lalu build ulang.

Layanan gratis tidur setelah lama tak dipakai. Simulator menampilkan "Menyalakan server kompilasi… (bisa ± 1 menit)" saat menunggu server bangun. Dengan batas tier gratis (512 MB, 0.1 CPU), kompilasi ESP32 terukur sekitar 12 detik dan AVR di bawah 1 detik.

Hugging Face Spaces juga bisa dipakai, tetapi Docker Space sekarang memerlukan langganan PRO.

### Toolchain untuk `npm run precompile` dan tes kompilasi

Di Debian/Ubuntu:

```bash
sudo apt-get install -y emscripten gcc-avr avr-libc arduino-core-avr
```

## Menambah proyek

1. Buat folder `src/content/projects/<slug>/`.
2. Isi `project.json` (skema di `src/lib/projectSchema.ts`), file kode bernama sama dengan `sketchName`, `notes.json` (penjelasan per baris), dan `circuit.json`.
3. Untuk board selain Raspberry Pi, jalankan `npm run precompile` dan commit isi `public/compiled/`.
4. Jalankan `npm test`. Pin yang tidak ada, catatan untuk baris kosong, atau hasil kompilasi yang usang akan ditolak dengan pesan yang jelas.

## Deploy ke Cloudflare Pages (gratis)

1. Push repo ke GitHub.
2. Di dashboard Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**, pilih repo ini.
3. Pengaturan build:
   - Framework preset: **Astro**
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variable: `NODE_VERSION` = `22`
   - Environment variable: `PUBLIC_COMPILE_URL` = alamat server kompilasi (boleh dikosongkan)
4. Simpan. Setiap push ke branch utama akan otomatis dibuild ulang.

Situs ini statis. Header isolasi untuk simulator ada di `public/_headers` dan ikut terpasang otomatis. Satu-satunya server adalah server kompilasi, yang juga bisa dijalankan gratis.

## Data yang masih perkiraan

Ukuran board ESP32 DevKit V1 (lebar, jarak baris header, posisi pin pertama) masih perkiraan. Ukur board fisik dengan jangka sorong, lalu perbarui konstanta di `src/boards/esp32DevkitV1.ts` beserta field `source`-nya.
