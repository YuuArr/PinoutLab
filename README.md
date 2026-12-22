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

- `src/sim` — mesin simulasi: netlist dan level sinyal, model komponen, runtime ESP32 (WebAssembly), AVR (avr8js), Raspberry Pi (Pyodide), penerjemah C/C++ di browser (`src/sim/interp`), dan worker
- `src/simulator` — halaman `/simulator/`: papan kerja, editor, panel Serial/HP/Telegram, klien server kompilasi
- `compiler/` — server kompilasi opsional untuk kode yang diubah pengguna (Docker)

## Simulator

Halaman `/simulator/?proyek=<slug>` memuat rangkaian dan kode proyek. Simulasi berjalan di Web Worker dan butuh `SharedArrayBuffer`, jadi situs dikirim dengan header `Cross-Origin-Opener-Policy: same-origin` dan `Cross-Origin-Embedder-Policy: require-corp` (lihat `astro.config.mjs` dan `public/_headers`). Daftar API yang didukung ada di `/simulator/dukungan/` (`src/simulator/support.ts`).

Dari mana program berasal:
1. Kode bawaan proyek: file di `public/compiled/` hasil `npm run precompile`. Tes gagal dengan pesan "jalankan npm run precompile" bila file itu usang.
2. Kode yang diubah: cache IndexedDB di browser, atau dikirim ke server kompilasi bila alamatnya diatur.
3. Tanpa server kompilasi (atau server tidak bisa dihubungi): kode yang diubah diperiksa dan dijalankan penerjemah C/C++ di browser (`src/sim/interp`). Ukuran `int`, luapan angka, dan perilaku pin mengikuti board aslinya; `tests/unit/interpDiff.test.ts` membandingkannya dengan program asli setiap proyek.
4. Raspberry Pi: Python dijalankan langsung di browser, tanpa server.

### Server kompilasi

Alamat server diambil dari parameter `?server=` di tautan (lalu disimpan di browser), atau dari variabel build `PUBLIC_COMPILE_URL`. Tanpa keduanya, semua kode tetap jalan: kode bawaan memakai program asli, kode yang diubah memakai penerjemah di browser. Server hanya perlu bila ingin kompilasi asli (avr-gcc / clang) untuk kode yang diubah.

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

### Demo portofolio dengan GitHub Codespaces (gratis, tanpa kartu kredit)

Server cukup dinyalakan saat demo. Repo ini sudah berisi `.devcontainer/`, jadi Codespaces langsung memasang toolchain dan menyalakan server.

1. Di GitHub, buka repo ini, lalu **Code → Codespaces → Create codespace on main**. Pembuatan pertama butuh beberapa menit.
2. Setelah terbuka, buka tab **PORTS**. Klik kanan port **7860 (Server kompilasi)**, lalu **Port Visibility → Public**.
3. Salin alamat port itu, misalnya `https://nama-codespace-7860.app.github.dev`.
4. Bagikan tautan simulator dengan parameter `server`:
   `https://alamat-situs/simulator/?proyek=rk-030&server=https://nama-codespace-7860.app.github.dev`

Alamat server disimpan di browser pengunjung, jadi tautan berikutnya cukup tanpa `server=`. Tautan "lupakan" di bawah papan kerja (atau `?server=hapus`) menghapusnya. Hanya alamat `https://` (atau `http://localhost`) yang diterima.

Codespace mati sendiri setelah 30 menit tidak dipakai. Untuk demo berikutnya, buka lagi codespace yang sama dari menu **Code → Codespaces**: alamatnya tetap sama selama codespace tidak dihapus. Akun GitHub gratis mendapat kuota Codespaces bulanan; hentikan codespace setelah demo agar kuota tidak terpakai.

Saat server mati, situs tetap jalan: kode bawaan memakai program asli, dan kode ESP32/Arduino/ATmega yang diubah dijalankan penerjemah di browser.

### Server di laptop sendiri (Windows)

Dengan Docker Desktop: `docker build -t rangkai-compiler compiler` sekali, lalu `docker run --rm -p 7860:7860 rangkai-compiler` setiap kali demo, dan buka simulator dengan `?server=http://localhost:7860`. Setelah demo, klik dua kali `scripts/windows/matikan-server.bat` untuk menghentikan server, menutup Docker Desktop, dan mematikan WSL.

### Server tetap (opsional)

Folder `compiler/` juga bisa di-deploy sebagai layanan Docker biasa (port dari `$PORT`, bawaan 7860), misalnya di Render dengan **Root Directory** = `compiler`, **Language** = Docker, dan **Health Check Path** = `/health`. Isi `PUBLIC_COMPILE_URL` di Cloudflare Pages dengan alamatnya. Kebanyakan layanan seperti ini meminta kartu kredit. Server ini berjalan dengan 256 MB RAM: kompilasi ESP32 terukur ±16 detik, AVR ±2 detik.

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
   - Environment variable: `PUBLIC_COMPILE_URL` = alamat server kompilasi tetap (opsional; kosongkan agar semua kode yang diubah berjalan dengan penerjemah di browser)
4. Simpan. Setiap push ke branch utama akan otomatis dibuild ulang.

Situs ini statis. Header isolasi untuk simulator ada di `public/_headers` dan ikut terpasang otomatis. Tidak ada server yang wajib: server kompilasi hanya tambahan.

## Data yang masih perkiraan

Ukuran board ESP32 DevKit V1 (lebar, jarak baris header, posisi pin pertama) masih perkiraan. Ukur board fisik dengan jangka sorong, lalu perbarui konstanta di `src/boards/esp32DevkitV1.ts` beserta field `source`-nya.
