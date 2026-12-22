# Rangkai Tahap 0 (Fondasi) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Situs statis Rangkai online, berisi galeri 4 board dengan pin akurat dan satu halaman proyek lengkap (RK-012 Palang pintu otomatis). Semua gambar rangkaian dan tabel sambungan dibuat dari data, bukan digambar tangan.

**Architecture:** Astro untuk halaman konten statis, dengan React island untuk bagian yang interaktif (penjelasan baris kode). Data pin board dan komponen ditulis dalam TypeScript sebagai satu sumber kebenaran. Komponen React SVG menggambar board, komponen, dan kabel dari data itu. Rangkaian proyek disimpan sebagai JSON (`Circuit`), lalu gambar dan tabel sambungan dihasilkan dari JSON yang sama.

**Tech Stack:** Astro 5, React 19, TypeScript (strict), Vitest + @testing-library/react, Playwright + @axe-core/playwright, zod (content collections), Cloudflare Pages (output statis `dist/`).

**Spec:** `docs/superpowers/specs/2026-12-22-rangkai-design.md`

## Global Constraints

- Semua teks UI berbahasa Indonesia. Identifier kode dalam bahasa Inggris.
- Font: IBM Plex Sans (teks), IBM Plex Mono (kode, label pin).
- Warna: teks `#121416`, teks redup `#575D64`, garis `#E3E3DF`, permukaan `#F6F6F4`, latar `#FFFFFF`, aksen `#B4532A`, aksen gelap `#8E3F1F`, latar catatan `#FBF4F0`, editor `#15171A`.
- Garis 1px, radius 6–12px, tanpa bayangan dekoratif, tanpa emoji. Ikon memakai SVG inline.
- Kontras teks minimal 4.5:1. Semua kontrol bisa dioperasikan dengan keyboard. Tombol yang hanya berisi ikon wajib punya `aria-label`.
- Satuan geometri data: **mm**, diukur dari pojok kiri atas board pada tampak atas. Skala gambar: **10 px per mm**. Pitch header: **2.54 mm**.
- Setiap `BoardDef`/`PartDef` wajib punya field `source` (URL datasheet/gambar mekanik resmi, atau "diukur dari board fisik, <tanggal>").
- Biaya Rp0: hanya output statis, tanpa server di tahap ini.
- Hormati `prefers-reduced-motion`.

## Review Focus

1. **Pin yang tidak ada di rangkaian** (`{part: "uno", pin: "D99"}`): build harus gagal dengan pesan yang menyebut file, part, dan pin. Tidak boleh diam-diam menggambar kabel di (0,0). Tes ada di Task 5.
2. **Dua kabel ke satu pin** (GND bersama): keduanya tergambar, dan tabel sambungan menampilkan dua baris. Tes ada di Task 5.
3. **Label pin dengan karakter khusus** (`TX→1`, `~11`, `3.3V`, `−`): tampil persis seperti di board, tanpa escape ganda. Tes ada di Task 4.
4. **Baris kode tanpa penjelasan** (baris kosong, `}`): tidak bisa dipilih, klik tidak berpengaruh, tidak ada crash, dan bukan target Tab. Tes ada di Task 7.
5. **Layar sempit 375px:** gambar board/rangkaian mengecil, tabel bisa digulir di dalam kotaknya sendiri, dan halaman tidak punya scroll horizontal. Tes ada di Task 8.

---

## File Structure

```
rangkai/
├─ astro.config.mjs, package.json, tsconfig.json, vitest.config.ts, playwright.config.ts
├─ src/
│  ├─ styles/tokens.css            # warna, font, spasi (Global Constraints)
│  ├─ geometry/types.ts            # PinDef, PartDef, Point, Voltage, PinKind
│  ├─ geometry/headers.ts          # helper baris header: headerRow()
│  ├─ boards/esp32DevkitV1.ts      # data ESP32 DevKit V1 30 pin
│  ├─ boards/arduinoUnoR3.ts       # data Uno R3 (dari koordinat mil)
│  ├─ boards/atmega328pDip.ts      # data ATmega328P DIP-28
│  ├─ boards/rpi4b.ts              # data header 40 pin Raspberry Pi 4
│  ├─ parts/hcsr04.ts, sg90.ts, powerRail.ts
│  ├─ parts/registry.ts            # getPart(id), findPin(part, pinId)
│  ├─ art/                         # satu komponen React SVG per part (artwork tanpa pin)
│  │  ├─ Esp32Art.tsx, UnoArt.tsx, AtmegaArt.tsx, Rpi4Art.tsx, Hcsr04Art.tsx, Sg90Art.tsx, PowerRailArt.tsx
│  ├─ render/PartView.tsx          # artwork + pin + label + <title> tooltip
│  ├─ circuit/types.ts             # Circuit, PlacedPart, Wire, PinRef, WireColor
│  ├─ circuit/resolve.ts           # pinPosition(), validateCircuit(), connectionRows()
│  ├─ render/CircuitView.tsx       # menggambar seluruh rangkaian
│  ├─ components/
│  │  ├─ SiteHeader.astro, SiteFooter.astro
│  │  ├─ BoardCard.astro, HeroBoard.tsx
│  │  ├─ ConnectionTable.astro, CodeExplainer.tsx, StepNav.astro
│  ├─ content.config.ts            # koleksi "projects" (zod)
│  ├─ content/projects/rk-012/{index.mdx, circuit.json, sketch.ino, notes.json}
│  └─ pages/{index.astro, proyek/[slug].astro}
└─ tests/
   ├─ unit/ (vitest)  e2e/ (playwright)
```

Tahap ini menjadi repo git baru di `rangkai/`. Commit dimulai dari Task 1.

---

### Task 1: Kerangka proyek dan token gaya

**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `src/styles/tokens.css`, `src/layouts/Base.astro`, `src/pages/index.astro` (sementara), `tests/unit/smoke.test.ts`, `.gitignore`, `README.md`

**Interfaces:**
- Produces: `Base.astro` dengan props `{ title: string; description?: string }`. Layout ini memuat `tokens.css` dan font Plex lewat `<link>` Google Fonts (`IBM+Plex+Sans:wght@400;500;600`, `IBM+Plex+Mono:wght@400;500;600`). Variabel CSS: `--c-text`, `--c-muted`, `--c-line`, `--c-surface`, `--c-bg`, `--c-accent`, `--c-accent-dark`, `--c-note`, `--c-editor`, `--font-sans`, `--font-mono`.

- [ ] **Step 1:** `npm create astro@latest rangkai -- --template minimal --typescript strict --no-install`, lalu `npx astro add react --yes`, lalu pasang `vitest @testing-library/react jsdom @playwright/test @axe-core/playwright zod` sebagai devDependencies. Skrip: `"test": "vitest run"`, `"e2e": "playwright test --trace off"`, `"check": "astro check"`.
- [ ] **Step 2: Tes gagal**: `tests/unit/smoke.test.ts` membaca `src/styles/tokens.css` dan memastikan string `--c-accent: #B4532A` ada di dalamnya.
- [ ] **Step 3:** Jalankan `npm test`. Harapan: FAIL (file belum ada).
- [ ] **Step 4:** Tulis `tokens.css` (nilai dari Global Constraints) dan `Base.astro`. Atur `playwright.config.ts` dengan `webServer: npm run build && npm run preview`, `baseURL http://localhost:4321`, dan proyek `desktop` (1440×900) serta `mobile` (375×812).
- [ ] **Step 5:** Jalankan `npm test && npm run check && npm run build`. Harapan: semua PASS, dan `dist/index.html` ada.
- [ ] **Step 6:** `git init` lalu commit `chore: kerangka astro, react, vitest, playwright dan token gaya`.

### Task 2: Model data part dan data ESP32 DevKit V1

**Files:**
- Create: `src/geometry/types.ts`, `src/geometry/headers.ts`, `src/boards/esp32DevkitV1.ts`, `src/parts/registry.ts`
- Test: `tests/unit/esp32.test.ts`, `tests/unit/registry.test.ts`

**Interfaces:**
- Produces:
```ts
export type Voltage = '3V3' | '5V' | 'VIN' | 'none';
export type PinKind = 'gpio' | 'power' | 'ground' | 'control' | 'nc';
export interface Point { x: number; y: number }                 // mm
export interface PinDef { id: string; label: string; at: Point; kind: PinKind;
  voltage: Voltage; func: string; warn?: string }
export interface PartDef { id: PartId; name: string; size: { w: number; h: number };
  pins: PinDef[]; source: string }
export type PartId = 'esp32-devkit-v1' | 'arduino-uno-r3' | 'atmega328p-dip28' | 'rpi4-b'
  | 'hc-sr04' | 'sg90' | 'power-rail';
// headers.ts
export function headerRow(start: Point, dir: 'down'|'right', specs: Array<Omit<PinDef,'at'>>, pitch?: number): PinDef[];
// registry.ts
export function getPart(id: PartId): PartDef;
export function findPin(part: PartDef, pinId: string): PinDef;   // throws UnknownPinError
export class UnknownPinError extends Error { partId: string; pinId: string }
```
- `id` pin ESP32: `L-<label>` dan `R-<label>` (contoh `L-VIN`, `R-D2`), karena `GND` muncul di dua sisi.

Data (urutan atas → bawah, USB di bawah, antena di atas):
- Kiri: `EN, VP, VN, D34, D35, D32, D33, D25, D26, D27, D14, D12, D13, GND, VIN`
- Kanan: `D23, D22, TX0, RX0, D21, D19, D18, D5, TX2, RX2, D4, D2, D15, GND, 3V3`
- `func` mengikuti tooltip di mockup (`boards.py`, `ESP_L`/`ESP_R`).
- `warn` wajib ada untuk: VP, VN, D34, D35 ("input saja"); D12, D2, D15 ("strapping pin"); TX0, RX0 ("dipakai Serial USB").
- `voltage`: semua GPIO `3V3`, VIN `VIN`, 3V3 `3V3`, GND `none`.
- Jarak antar-baris kiri–kanan dan posisi pin pertama **diambil dari sumber yang dicatat di `source`**. Kalau tidak ada gambar mekanik resmi untuk board DOIT, ukur board fisik dengan jangka sorong, lalu catat di `source`.

- [ ] **Step 1: Tes gagal** `esp32.test.ts`:
  - 30 pin.
  - Label kiri dan kanan sama persis dengan daftar di atas, dalam urutan yang sama.
  - Selisih `at.y` antar-pin berurutan = 2.54 (toleransi 1e-9).
  - Semua pin kiri punya `at.x` yang sama, begitu juga semua pin kanan.
  - Pin yang disebut di atas punya `warn`.
  - `source` tidak kosong.
- [ ] **Step 2: Tes gagal** `registry.test.ts`:
  - `findPin(getPart('esp32-devkit-v1'), 'R-D2').label === 'D2'`
  - `findPin(..., 'R-D99')` melempar `UnknownPinError` yang pesannya memuat `esp32-devkit-v1` dan `R-D99`.
- [ ] **Step 3:** Jalankan `npm test`. Harapan: FAIL.
- [ ] **Step 4:** Implementasikan `types.ts`, `headerRow`, data ESP32, dan registry.
- [ ] **Step 5:** Jalankan `npm test`. Harapan: PASS.
- [ ] **Step 6:** Commit `feat: model data part dan pin esp32 devkit v1`.

### Task 3: Data Arduino Uno R3, ATmega328P DIP-28, dan Raspberry Pi 4

**Files:**
- Create: `src/boards/arduinoUnoR3.ts`, `src/boards/atmega328pDip.ts`, `src/boards/rpi4b.ts`; Modify: `src/parts/registry.ts`
- Test: `tests/unit/uno.test.ts`, `tests/unit/atmega.test.ts`, `tests/unit/rpi.test.ts`

**Interfaces:**
- Consumes: `PartDef`, `PinDef`, `headerRow`, `getPart` (Task 2)
- Produces: `export function milToMm(xMil: number, yMilFromBottom: number): Point` di `arduinoUnoR3.ts`, dengan rumus `{ x: xMil*0.0254, y: (2100 - yMilFromBottom)*0.0254 }`. Ukuran Uno: 2700 × 2100 mil.

Data Uno (x dalam mil):
- Header atas (y = 2000 mil):
  `SCL 840, SDA 940, AREF 1040, GND 1140, 13 1240, 12 1340, ~11 1440, ~10 1540, ~9 1640, 8 1740, 7 1900, ~6 2000, ~5 2100, 4 2200, ~3 2300, 2 2400, TX→1 2500, RX←0 2600`
- Header bawah (y = 100 mil):
  `(NC) 1000, IOREF 1100, RESET 1200, 3.3V 1300, 5V 1400, GND 1500, GND 1600, Vin 1700, A0 2000 … A5 2500`
- `id` pin Uno: `D0…D13`, `SCL`, `SDA`, `AREF`, `GND-T`, `NC`, `IOREF`, `RESET`, `3V3`, `5V`, `GND-1`, `GND-2`, `VIN`, `A0…A5`. `label` sama persis dengan silkscreen di atas, termasuk `~`, `→`, `←`.

Data ATmega328P (pin 1 di kiri atas, berlawanan arah jarum jam):
- `PC6 RESET, PD0 RXD, PD1 TXD, PD2, PD3, PD4, VCC, GND, PB6 XTAL1, PB7 XTAL2, PD5, PD6, PD7, PB0, PB1, PB2, PB3 MOSI, PB4 MISO, PB5 SCK, AVCC, AREF, GND, PC0, PC1, PC2, PC3, PC4 SDA, PC5 SCL`
- `id` = `P1…P28`. Jarak baris 7.62 mm.

Data Raspberry Pi 4:
- `id` = `P1…P40`, `label` = daftar `RPI` di mockup (`boards.py`).
- Pin ganjil di baris dalam, pin genap di baris tepi papan.
- Posisi pin 1 diambil dari gambar mekanik resmi Raspberry Pi 4 Model B, dicatat di `source`.
- `kind`: `3V3`/`5V` → `power`, `GND` → `ground`, `ID_SD`/`ID_SC` → `control`, lainnya `gpio`.

- [ ] **Step 1: Tes gagal** `uno.test.ts`:
  - 32 pin.
  - `findPin(uno,'D7').at.x - findPin(uno,'D8').at.x` mendekati `160*0.0254` (celah 160 mil).
  - `findPin(uno,'D0').label === 'RX←0'`, dan `findPin(uno,'D11').label === '~11'`.
  - Pin PWM tepat `D3, D5, D6, D9, D10, D11` (dicek dari awalan `~`).
- [ ] **Step 2: Tes gagal** `atmega.test.ts`:
  - 28 pin, `P1.label === 'PC6 RESET'`, `P28.label === 'PC5 SCL'`.
  - `P1` dan `P28` punya y yang sama, dengan x berbeda sejauh 7.62 mm.
- [ ] **Step 3: Tes gagal** `rpi.test.ts`:
  - 40 pin, `P1.label === '3V3'`, `P2.label === '5V'`, `P40.label === 'GPIO21'`.
  - GND tepat di `6, 9, 14, 20, 25, 30, 34, 39`.
  - `P1` dan `P2` punya x yang sama dengan selisih y 2.54.
- [ ] **Step 4:** Jalankan `npm test`. Harapan: FAIL.
- [ ] **Step 5:** Implementasikan ketiga data lalu daftarkan di registry.
- [ ] **Step 6:** Jalankan `npm test`. Harapan: PASS.
- [ ] **Step 7:** Commit `feat: data pin arduino uno r3, atmega328p dip-28, raspberry pi 4`.

### Task 4: Komponen part pendukung dan `PartView`

**Files:**
- Create: `src/parts/hcsr04.ts`, `src/parts/sg90.ts`, `src/parts/powerRail.ts`, `src/art/*.tsx` (7 file), `src/render/PartView.tsx`
- Test: `tests/unit/partview.test.tsx`, `tests/unit/parts.test.ts`

**Interfaces:**
- Consumes: `PartDef`, `getPart`, `findPin`
- Produces:
```tsx
export interface PartState { [key: string]: string | number | boolean }   // mis. { led: true, servoAngle: 90, distanceCm: 12 }
export function PartView(props: { partId: PartId; x: number; y: number; rotation?: 0|90|180|270;
  scale?: number; state?: PartState; showLabels?: boolean }): JSX.Element  // <g> dalam satuan px (10 px/mm)
```
- Pin HC-SR04: `VCC, TRIG, ECHO, GND` (label silkscreen `VCC, Trig, Echo, Gnd`). `ECHO` bertegangan `5V`, dengan `warn` "keluaran 5V".
- Pin SG90 (ujung konektor): `GND` cokelat, `5V` merah, `SIG` oranye.
- Power rail: `id` `P+0…P+n` dan `N−0…N−n`, dengan panjang 12 lubang.
- Artwork digambar ulang dari mockup (`boards.py`). Artwork tidak menggambar pin. Pin, label, dan `<title>` digambar oleh `PartView` dari data.

- [ ] **Step 1: Tes gagal** `partview.test.tsx`:
  - Render `PartView` untuk `arduino-uno-r3` menghasilkan 32 elemen `[data-pin]`.
  - Elemen `[data-pin="D1"]` berisi teks `TX→1` (bukan `TX&rarr;1`), dan `<title>` pin itu memuat `func`-nya.
  - Rotasi 90 menghasilkan atribut `transform` yang memuat `rotate(90)`.
- [ ] **Step 2: Tes gagal** `parts.test.ts`:
  - `findPin(getPart('hc-sr04'),'ECHO').voltage === '5V'`.
  - Jarak antar-pin HC-SR04 = 2.54.
- [ ] **Step 3:** Jalankan `npm test`. Harapan: FAIL.
- [ ] **Step 4:** Implementasikan data part, artwork, dan `PartView`. Pin digambar sebagai `<g data-pin={id}>` di posisi `at × 10`.
- [ ] **Step 5:** Jalankan `npm test`. Harapan: PASS.
- [ ] **Step 6:** Commit `feat: part hc-sr04, sg90, power rail dan PartView`.

### Task 5: Model rangkaian, validasi, dan `CircuitView`

**Files:**
- Create: `src/circuit/types.ts`, `src/circuit/resolve.ts`, `src/render/CircuitView.tsx`
- Test: `tests/unit/circuit.test.ts`, `tests/fixtures/circuit-*.json`

**Interfaces:**
- Consumes: `PartView`, `findPin`, `getPart`
- Produces:
```ts
export type WireColor = 'red'|'black'|'yellow'|'green'|'orange'|'brown'|'blue'|'purple'|'white';
export interface PinRef { part: string; pin: string }        // part = id instance di circuit
export interface PlacedPart { id: string; type: PartId; x: number; y: number; rotation?: 0|90|180|270; scale?: number }
export interface Wire { from: PinRef; to: PinRef; color: WireColor; via?: Point[] }   // via dalam px
export interface Circuit { parts: PlacedPart[]; wires: Wire[] }
export interface CircuitIssue { wireIndex: number; ref: PinRef; message: string }
export function pinPosition(c: Circuit, ref: PinRef): Point;           // px global
export function validateCircuit(c: Circuit): CircuitIssue[];
export interface ConnectionRow { n: number; from: string; to: string; color: WireColor; colorName: string }
export function connectionRows(c: Circuit): ConnectionRow[];           // "HC-SR04 TRIG" → "Arduino Uno D9"
export const WIRE_HEX: Record<WireColor, string>;                     // red #D33A2C, black #1B1D20, yellow #E2B714, green #2E9E5B, orange #F08A24, brown #7A4A22, blue #2B5BD7, purple #7C4DFF, white #F4F4F2
export const WIRE_NAME_ID: Record<WireColor, string>;                 // Merah, Hitam, Kuning, Hijau, Oranye, Cokelat, Biru, Ungu, Putih
```
- Teks `from`/`to` di tabel = `<nama part pendek> <label pin>`. Nama pendek: `Arduino`, `ESP32`, `HC-SR04`, `Servo`, `Breadboard`. Label rail ditampilkan sebagai `Jalur +` / `Jalur −`.
- Kabel digambar sebagai polyline `from → via… → to`, dengan bayangan tipis dan titik ujung. Arahkan kursor ke kabel untuk melihat `<title>` berisi `"<from> → <to>"`.

- [ ] **Step 1: Tes gagal** `circuit.test.ts`:
  - Fixture valid menghasilkan `validateCircuit` = `[]`.
  - Fixture dengan `{part:'uno', pin:'D99'}` menghasilkan satu issue yang `message`-nya memuat `D99` dan `arduino-uno-r3`.
  - Fixture dengan part instance yang tidak ada (`part:'x'`) menghasilkan issue.
  - Dua kabel dari `uno.GND-1` menghasilkan `connectionRows` dengan dua baris yang `from`-nya `Arduino GND`.
  - `pinPosition` untuk pin pada part yang dirotasi 90° sama dengan posisi hasil `transform` SVG (dihitung manual di tes untuk satu pin).
- [ ] **Step 2:** Jalankan `npm test`. Harapan: FAIL.
- [ ] **Step 3:** Implementasikan `resolve.ts` dan `CircuitView` dengan props `{ circuit: Circuit; state?: Record<string, PartState>; label: string }`. Komponen merender `<svg role="img" aria-label={label}>`. viewBox dihitung dari batas semua part ditambah 20px.
- [ ] **Step 4:** Jalankan `npm test`. Harapan: PASS.
- [ ] **Step 5:** Commit `feat: model rangkaian, validasi pin dan CircuitView`.

### Task 6: Koleksi proyek dan konten RK-012

**Files:**
- Create: `src/content.config.ts`, `src/content/projects/rk-012/{index.mdx, circuit.json, sketch.ino, notes.json}`, `src/lib/loadProject.ts`
- Test: `tests/unit/content.test.ts`

**Interfaces:**
- Consumes: `Circuit`, `validateCircuit`
- Produces:
  - Skema frontmatter: `{ code: string /^RK-\d{3}$/, title, summary, board: PartId, level: 'Pemula'|'Menengah'|'Mahir', minutes: number, concepts: {title, minutes, href}[], variants: {title, href}[] }`.
  - `notes.json`: `Array<{ line: number; why: string; tryIt?: string }>` (line mulai dari 1).
  - `loadProject(slug): Promise<{ meta, circuit: Circuit, sketch: string, notes: LineNote[] }>`. Fungsi ini **melempar error** kalau `validateCircuit` tidak kosong, atau kalau ada `note.line` di luar jumlah baris sketch. Pesannya memuat path file.
- Isi RK-012: sama dengan mockup halaman proyek.
  - Sketch dan teks penjelasan diambil dari `Proyek.dc.html`.
  - Rangkaian: Uno, rail, HC-SR04, SG90.
  - Sambungan: 5V→rail+, GND→rail−, HC VCC/GND→rail, TRIG→D9, ECHO→D10, servo merah/cokelat→rail, servo oranye→D6.
  - `sketch.ino` harus lengkap dan benar-benar bisa dikompilasi untuk Uno, termasuk fungsi `bacaJarak()` yang memakai `pulseIn` dan rumus `durasi * 0.0343 / 2`.

- [ ] **Step 1: Tes gagal** `content.test.ts`:
  - `loadProject('rk-012')` berhasil.
  - `connectionRows` menghasilkan 9 baris, dengan baris ke-5 = `HC-SR04 Trig → Arduino ~9`, kabel kuning.
  - Setiap `note.line` mengarah ke baris yang tidak kosong.
  - Ubah salinan fixture agar pinnya `D99`, lalu `loadProject` harus melempar error.
- [ ] **Step 2:** Jalankan `npm test`. Harapan: FAIL.
- [ ] **Step 3:** Implementasikan koleksi, file konten, dan `loadProject`.
- [ ] **Step 4:** Jalankan `npm test`. Harapan: PASS. Kalau `arduino-cli` tersedia di mesin, jalankan juga `arduino-cli compile --fqbn arduino:avr:uno src/content/projects/rk-012`. Harapan: sukses.
- [ ] **Step 5:** Commit `feat: koleksi proyek dan konten rk-012`.

### Task 7: `CodeExplainer` (island penjelasan baris)

**Files:**
- Create: `src/components/CodeExplainer.tsx`
- Test: `tests/unit/codeExplainer.test.tsx`

**Interfaces:**
- Consumes: `LineNote` (Task 6)
- Produces: `CodeExplainer(props: { filename: string; source: string; notes: LineNote[]; initialLine?: number })`

Perilaku:
- Setiap baris yang punya note dirender sebagai `<button>`. Baris tanpa note dirender sebagai `<span>`, jadi tidak bisa dipilih dan bukan target Tab.
- Baris terpilih punya `aria-pressed="true"`, latar `#2A2016`, dan garis kiri 3px `#D9824F`.
- Panel di sebelahnya menampilkan "Baris N", isi kodenya, `why`, dan, kalau ada, "Coba ubah: …".
- Panel penjelasan punya `aria-live="polite"`.
- Tombol panah atas/bawah memindahkan pilihan ke baris ber-note sebelumnya atau berikutnya.

- [ ] **Step 1: Tes gagal**:
  - Baris 1 adalah button.
  - Baris 4 yang kosong bukan button.
  - Klik baris 12 menampilkan "Kalau jarak kurang dari 20 cm" dan "Coba ubah".
  - Menekan panah bawah dari baris 12 memilih baris 13.
- [ ] **Step 2:** Jalankan `npm test`. Harapan: FAIL.
- [ ] **Step 3:** Implementasikan.
- [ ] **Step 4:** Jalankan `npm test`. Harapan: PASS.
- [ ] **Step 5:** Commit `feat: CodeExplainer penjelasan per baris`.

### Task 8: Halaman beranda dan halaman proyek

**Files:**
- Create: `src/components/{SiteHeader.astro, SiteFooter.astro, BoardCard.astro, HeroBoard.tsx, ConnectionTable.astro, StepNav.astro}`, `src/pages/proyek/[slug].astro`; Modify: `src/pages/index.astro`
- Test: `tests/e2e/home.spec.ts`, `tests/e2e/project.spec.ts`

**Interfaces:**
- Consumes: `PartView`, `CircuitView`, `connectionRows`, `loadProject`, `CodeExplainer`, `Base.astro`
- Produces: rute `/` dan `/proyek/rk-012/`.

Tata letak mengikuti mockup Beranda dan Halaman proyek:
- **HeroBoard:** ESP32 dengan callout D23, D2, EN, dan VIN. Callout memakai garis aksen dan teks Plex Sans 15/13px.
- **Galeri:** 4 `BoardCard`. Setiap kartu berisi `PartView` tanpa label, nama board, dan satu baris spesifikasi:
  - "30 pin · Wi-Fi + Bluetooth · 3.3V logic"
  - "ATmega328P · 14 digital, 6 analog · 5V"
  - "AVR murni · pemrograman register"
  - "Header GPIO 40 pin · Python"
- **Daftar proyek:** diambil dari koleksi.
- **Halaman proyek:** breadcrumb → judul dan meta (`dl`) → `StepNav` (langkah 2 aktif) → figure `CircuitView` beserta `ConnectionTable` → catatan servo → `CodeExplainer` (`client:visible`) → konsep → varian.
- Tombol "Buka di simulator" menuju `/simulator/?proyek=rk-012`. Halaman simulator baru dibangun di tahap 1, jadi untuk sekarang tombol ini memakai `aria-disabled="true"` dengan teks bantu "Segera hadir".

- [ ] **Step 1: Tes gagal** `home.spec.ts`:
  - Ada `h1` berisi "Belajar mikrokontroler".
  - Ada 4 kartu board.
  - Arahkan kursor ke `[data-pin="R-D2"]` di hero, lalu `title`-nya memuat "LED biru onboard".
  - `AxeBuilder` tidak menemukan pelanggaran `serious`/`critical`.
- [ ] **Step 2: Tes gagal** `project.spec.ts`:
  - Tabel sambungan berisi 9 baris.
  - Klik baris kode 13 memunculkan teks "Memutar servo ke 90°".
  - Di proyek `mobile` (375px), `document.documentElement.scrollWidth <= 375`.
  - Axe tidak menemukan pelanggaran `serious`/`critical`.
- [ ] **Step 3:** Jalankan `npm run e2e`. Harapan: FAIL.
- [ ] **Step 4:** Implementasikan komponen dan halaman.
- [ ] **Step 5:** Jalankan `npm run e2e && npm test && npm run check`. Harapan: semua PASS.
- [ ] **Step 6:** Commit `feat: halaman beranda dan halaman proyek`.

### Task 9: Deploy ke Cloudflare Pages

**Files:**
- Modify: `README.md` (cara build, tes, dan deploy), `astro.config.mjs` (`site`, `output: 'static'`)

- [ ] **Step 1:** Jalankan `npm run build`. Pastikan `dist/` hanya berisi file statis, tanpa fungsi server.
- [ ] **Step 2:** Pemilik menghubungkan repo GitHub ke Cloudflare Pages dengan pengaturan: perintah build `npm run build`, folder output `dist`, Node 20. Langkah ini dikerjakan pemilik di dashboard Cloudflare. Agen tidak membuat akun atau token.
- [ ] **Step 3:** Jalankan Playwright `home.spec.ts` terhadap URL produksi lewat `BASE_URL=<url> npm run e2e -- tests/e2e/home.spec.ts`. Harapan: PASS.
- [ ] **Step 4:** Commit `docs: cara build, tes dan deploy`.

---

## Setelah tahap 0: rencana tahap 1 (ditulis terpisah)

1. **1A — Server kompilasi:** Docker berisi `arduino-cli`, `avr-gcc`, Emscripten, dan header tiruan ESP32. Endpoint `POST /compile`, sandbox, cache, dan rate limit. Deploy ke Hugging Face Spaces.
2. **1B — Mesin ESP32:** runtime wasm di Web Worker, API tiruan (GPIO, `ledc`, `Serial`, `BluetoothSerial`, bot Telegram, `pulseIn`), model komponen, dan tes golden.
3. **1C — Simulator UI:** papan kerja (tarik komponen, pasang kabel), validasi rangkaian (§6.2 spec), HP virtual, Telegram virtual, Serial Monitor, editor CodeMirror, dan 3 proyek ESP32.
