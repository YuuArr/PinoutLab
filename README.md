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
| `npm run build` | Build statis ke `dist/` |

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

## Menambah proyek

1. Buat folder `src/content/projects/<slug>/`.
2. Isi `project.json` (skema di `src/lib/projectSchema.ts`), file kode bernama sama dengan `sketchName`, `notes.json` (penjelasan per baris), dan `circuit.json`.
3. Jalankan `npm test`. Pin yang tidak ada, atau catatan untuk baris kosong, akan ditolak dengan pesan berisi path filenya.

## Deploy ke Cloudflare Pages (gratis)

1. Push repo ke GitHub.
2. Di dashboard Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**, pilih repo ini.
3. Pengaturan build:
   - Framework preset: **Astro**
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variable: `NODE_VERSION` = `22`
4. Simpan. Setiap push ke branch utama akan otomatis dibuild ulang.

Situs ini sepenuhnya statis, jadi tidak ada fungsi server atau biaya.

## Data yang masih perkiraan

Ukuran board ESP32 DevKit V1 (lebar, jarak baris header, posisi pin pertama) masih perkiraan. Ukur board fisik dengan jangka sorong, lalu perbarui konstanta di `src/boards/esp32DevkitV1.ts` beserta field `source`-nya.
