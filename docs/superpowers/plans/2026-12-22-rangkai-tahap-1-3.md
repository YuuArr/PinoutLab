# Rangkai Tahap 1–3 (Simulator ESP32, Arduino/AVR, Raspberry Pi) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Simulator di browser untuk keempat board. Hasil akhirnya:
- 3 proyek ESP32, 3 proyek Arduino, 1 proyek AVR register, dan 2 proyek Raspberry Pi berjalan.
- Semua proyek bisa diubah kodenya, dengan validasi rangkaian sebelum dijalankan.

**Architecture:**
- **Netlist dan bus sinyal:** rangkaian (`Circuit`) diubah menjadi netlist. Bus sinyal menentukan level tiap net. Model komponen (LED, servo, HC-SR04, L298N, motor, buzzer, tombol, potensiometer) membaca dan menulis bus.
- **Mesin per board, masing-masing di Web Worker:**
  - ESP32: WebAssembly hasil Emscripten dari header Arduino-ESP32 tiruan.
  - Uno/ATmega: `avr8js` menjalankan `.hex` asli.
  - Raspberry Pi: Pyodide dengan modul `RPi.GPIO` dan `gpiozero` tiruan.
- **Komunikasi worker:**
  - Mesin ESP32 dan Pi memblokir di `delay`/`time.sleep` memakai `Atomics.wait`.
  - Masukan dari UI (tombol, jarak, byte Bluetooth, pesan Telegram) lewat `SharedArrayBuffer`.
  - Keluaran lewat `postMessage`.
  - Situs dibuat *cross-origin isolated* (COOP/COEP).
- **Kode bawaan:** dikompilasi saat build lewat `npm run precompile` (butuh emcc/avr-gcc lokal). Hasilnya di-commit ke `public/compiled/` beserta hash sumbernya.
- **Kode yang diubah pengguna:** dikirim ke server kompilasi Node (Docker, Hugging Face Spaces).

**Tech Stack:** avr8js, pyodide, CodeMirror 6, Emscripten 3.1 (`STANDALONE_WASM`), avr-gcc + arduino-core-avr 1.8.6, Node `http` (server, tanpa dependensi), @fontsource IBM Plex.

**Spec:** `docs/superpowers/specs/2026-12-22-rangkai-design.md`

## Global Constraints

- Semua Global Constraints rencana tahap 0 tetap berlaku: bahasa UI Indonesia, token warna, dan a11y 4.5:1.
- Spec §3: "Simulasi yang diam-diam berperilaku berbeda dari alat asli tanpa memberi tahu pengguna" adalah **kegagalan**. Konsekuensinya:
  - API atau library yang tidak didukung menghasilkan error berbahasa Indonesia yang menyebut daftar dukungan.
  - Library yang didukung: `Arduino.h`, `BluetoothSerial.h`, `WiFi.h`, `WiFiClientSecure.h`, `UniversalTelegramBot.h`, `ESP32Servo.h` (ESP32); `Servo.h` (Uno).
- Tidak ada Telegram atau Bluetooth sungguhan. Token bot di kode tidak pernah dikirim ke mana pun.
- Biaya Rp0. Situs harus tetap berfungsi tanpa server kompilasi untuk kode bawaan.
- Server kompilasi:
  - Ukuran sumber maksimal 64 KiB.
  - Waktu kompilasi maksimal 30 detik.
  - Rate limit 10 kompilasi per menit per IP.
  - Hanya `#include <nama.h>` dari daftar izin; path, `..`, `"..."`, `asm`, `.incbin`, dan `_Pragma` ditolak.
  - Kode pengguna tidak pernah dieksekusi di server.
- Ilustrasi part baru wajib dibuat dari data pin dengan field `source`, seperti tahap 0.

## Review Focus

1. Kode tanpa `delay` (loop ketat): worker tetap responsif terhadap tombol Hentikan (`worker.terminate`). UI tidak membeku dan status tetap terkirim (dibatasi sekitar 30 fps). Tes ada di T5.
2. Kabel atau komponen dilepas saat simulasi berjalan: simulasi dihentikan dan harus dijalankan ulang, bukan berperilaku setengah-setengah. Tes ada di T8.
3. Server kompilasi menerima `#include "/etc/passwd"` atau `.incbin`: ditolak sebelum compiler jalan. Tes ada di T4.
4. Pin di kode berbeda dengan pin di rangkaian (misalnya `pinMode(5)` tetapi LED di D4): simulasi tetap jalan dan LED tidak menyala, persis seperti alat asli. Validasi statis tidak melarang. Tes ada di T6.
5. Server tidur atau mati: status jujur "Menyalakan server kompilasi… (bisa ± 1 menit)", lalu error yang jelas. Kode bawaan tetap jalan. Tes ada di T9.

---

## File Structure (baru)

```
src/sim/netlist.ts          # Circuit → nets (union kabel), edge resistor, resolveLevel()
src/sim/validate.ts         # aturan §6.2 → Warning[]
src/sim/models.ts           # model komponen: LED, servo, HC-SR04, L298N, motor, buzzer, tombol, pot
src/sim/inputs.ts           # tata letak SharedArrayBuffer (InputChannel) + ring buffer byte
src/sim/protocol.ts         # pesan worker ⇄ UI
src/sim/esp32/runtime.ts    # imports wasm env + wasi stub, loop setup/loop
src/sim/avr/runtime.ts      # avr8js CPU + port/timer/usart/adc ↔ bus
src/sim/pi/runtime.ts       # pyodide + modul tiruan
src/sim/pi/fake_gpio.py     # RPi.GPIO + gpiozero tiruan
src/sim/worker.ts           # memilih runtime per board
src/sim/clock.ts            # RealClock (Atomics.wait) | VirtualClock (tes)
src/boards/... src/parts/...# part baru: led, resistor, button, buzzer, pot, l298n, tt-motor, battery-2x18650, power-5v
src/simulator/*.tsx         # UI: Workbench, Palette, WireForm, Editor, SerialMonitor, PhonePanel, TelegramPanel, Warnings
src/pages/simulator.astro
compiler/                   # server: server.mjs, compile.mjs, sanitize.mjs, esp32-sdk/include/*.h, Dockerfile, README
scripts/precompile.mjs      # mengompilasi kode bawaan → public/compiled/<slug>.{wasm,hex}
public/_headers             # COOP/COEP untuk Cloudflare Pages
```

---

### Task 1: Part baru dan isolasi origin

**Files:** `src/parts/{led,resistor,button,buzzer,potentiometer,l298n,ttMotor,battery,power5v}.ts` + art; `public/_headers`; `astro.config.mjs` (vite headers); font self-host.

**Produces:** PartId baru:
- `'led-5mm'`: pin `A`, `K`.
- `'resistor'`: pin `1`, `2`. `PlacedPart.props.value` berisi teks seperti `'220 Ω'`.
- `'button-6mm'`: pin `1a`, `1b`, `2a`, `2b`. 1a–1b tersambung di dalam, begitu juga 2a–2b. Ditekan berarti 1 tersambung ke 2.
- `'buzzer'`: pin `+`, `−` (id `P`, `N`).
- `'potentiometer'`: pin `1`, `W`, `3`.
- `'l298n'`: pin `ENA IN1 IN2 IN3 IN4 ENB 12V GND 5V OUT1..OUT4`.
- `'tt-motor'`: pin `M1`, `M2`.
- `'battery-2x18650'`: pin `+`, `−` (id `P`, `N`), tegangan 7.4V.
- `'power-5v'`: modul catu breadboard, pin `5V`, `GND`.

`PlacedPart` mendapat `props?: { value?: string }`.

- [ ] Tes: data tiap part (jumlah pin, pitch 2.54, `source`). L298N: header IN berurutan ENA, IN1–IN4, ENB.
- [ ] Tes: `PartView` menggambar semua part. LED menyala lewat `state.on`, motor berputar lewat `state.speed`.
- [ ] Tes e2e: respons halaman memuat `Cross-Origin-Opener-Policy: same-origin` dan `Cross-Origin-Embedder-Policy: require-corp`, serta `crossOriginIsolated === true`.
- [ ] Commit `feat: part tahap 1 dan isolasi origin`.

### Task 2: Netlist dan level sinyal

**Produces:**
```ts
export interface Netlist { netOf(ref: PinRef): number; nets: PinRef[][]; resistorEdges: [number, number][]; }
export function buildNetlist(c: Circuit, pressed?: Set<string>): Netlist;   // pressed = id tombol yang ditekan
export type Driver = { net: number; level: 0 | 1; kind: 'signal' | 'rail' };
export function resolveLevels(n: Netlist, drivers: Driver[]): Map<number, 0 | 1 | null>;
```

Aturan:
- Kabel menyatukan net dengan biaya 0. Resistor menghubungkan dua net dengan biaya 1.
- Lubang `P+*` pada rail menjadi satu net, begitu juga `N-*`. Pasangan pin internal tombol juga disatukan.
- Level sebuah net = driver dengan biaya terkecil. Kalau biayanya seri, driver `signal` mengalahkan `rail`. Tanpa driver, level `null` (mengambang).
- Pin GND board dan `−` baterai/catu adalah driver rail level 0. Pin 5V/3V3/VIN dan `+` adalah driver rail level 1.

- [ ] Tes:
  - Rail menyatukan lubang.
  - LED → resistor → GPIO: level anoda mengikuti GPIO.
  - Pembagi 1k/2k: node mengikuti ECHO.
  - Pull-up 10k ke 3V3 bernilai 1, dan menjadi 0 saat tombol ke GND ditekan.
  - Net tanpa driver bernilai `null`.
- [ ] Commit `feat: netlist dan resolusi level sinyal`.

### Task 3: Validasi rangkaian (§6.2)

**Produces:** `validateWiring(c: Circuit, board: PartId): Warning[]`, dengan `Warning = { rule: RuleId; message: string; refs: PinRef[] }`.

RuleId:
- `input-only-output`: pin ESP32 GPIO34–39 tersambung ke masukan komponen (anoda LED, IN L298N, SIG servo, buzzer +).
- `5v-into-3v3`: net biaya-0 berisi pin GPIO ESP32 (atau GPIO Pi) dan keluaran 5V (ECHO HC-SR04).
- `led-no-resistor`: jalur dari anoda/katoda LED ke driver tanpa resistor.
- `strapping-load`: GPIO0/2/12/15 ESP32 tersambung ke komponen.
- `no-common-ground`: GND board tidak satu net dengan GND L298N atau `−` baterai, padahal ada sinyal di antaranya.
- `servo-from-board`: pin 5V servo, atau 12V L298N, satu net dengan pin 5V/VIN/3V3 board.

Pesan memakai bahasa sederhana. Contoh: "ECHO HC-SR04 mengeluarkan 5V, padahal D18 ESP32 hanya tahan 3.3V. Pasang pembagi tegangan 1k/2k."

- [ ] Tes per aturan: satu fixture lolos dan satu fixture gagal (12 tes). Ditambah: rangkaian bawaan semua proyek bebas peringatan kecuali RK-012, yang mendapat `servo-from-board` (memang disengaja dan dijelaskan di catatan).
- [ ] Commit `feat: validasi rangkaian`.

### Task 4: Server kompilasi

**Files:** `compiler/{server.mjs,compile.mjs,sanitize.mjs,prototypes.mjs,errors.mjs,esp32-sdk/include/*.h,esp32-sdk/src/*.cpp,Dockerfile,README.md}`; tes di `tests/compiler/*.test.ts` (Vitest, `environment: node`).

**Produces:**
- `POST /compile`:
  - Masukan JSON `{ board: 'esp32'|'uno'|'atmega328p', source: string }`.
  - Sukses: `200 { ok: true, format: 'wasm'|'hex', data: base64, hash }`.
  - Gagal: `400 { ok: false, errors: { line, message, hint }[] }` atau `429`.
- `GET /health`.
- `sanitize(source, board): string | null`, mengembalikan alasan penolakan.
- `addPrototypes(ino): string`: memindai definisi fungsi tingkat atas lalu menyisipkan deklarasinya setelah include terakhir, seperti preprosesor Arduino.
- `translateError(stderr): {line,message,hint}[]`. Pola gcc yang umum diterjemahkan ke bahasa Indonesia: `was not declared in this scope`, `expected ';'`, `No such file`, `undefined reference`.
- Toolchain:
  - ESP32: `emcc -O2 -std=gnu++17 -sSTANDALONE_WASM --no-entry -Wl,--allow-undefined -sEXPORTED_FUNCTIONS=_setup,_loop,_malloc -Iesp32-sdk/include sketch.cpp esp32-sdk/src/*.cpp`.
  - Uno: `avr-g++ -mmcu=atmega328p -DF_CPU=16000000L -DARDUINO=10806 -DARDUINO_AVR_UNO -DARDUINO_ARCH_AVR` dengan core dan variant dari `/usr/share/arduino/hardware/arduino/avr`, library Servo. Core dibangun sekali ke `core.a`.
  - ATmega: `avr-gcc -mmcu=atmega328p -DF_CPU=8000000UL -Os`.
- Cache LRU 200 entri berdasarkan `sha256(board+source)`. Rate limit token bucket per IP.

- [ ] Tes:
  - `sanitize` menolak `#include "x"`, `#include </etc/passwd>`, `#include <../a.h>`, `.incbin`, `asm(`, `_Pragma`, sumber > 64 KiB, dan library di luar daftar izin.
  - `addPrototypes` pada sketch RK-012 menyisipkan `long bacaJarak();`.
  - `translateError` pada stderr contoh.
  - Kompilasi sungguhan ketiga board menghasilkan wasm/hex yang valid (header `\0asm`, baris `:1000…`).
  - HTTP: 429 setelah 10 permintaan; 400 untuk JSON rusak.
- [ ] Commit `feat: server kompilasi`.

### Task 5: Mesin ESP32 (wasm)

**Produces:**
```ts
export interface Clock { nowUs(): number; sleepUs(us: number): void; }
export class VirtualClock implements Clock {}          // tes: sleep memajukan waktu seketika
export class RealClock implements Clock {}             // worker: Atomics.wait
export interface Esp32Host { clock: Clock; inputs: InputChannel; bus: SimBus; emit(e: SimEvent): void; }
export async function createEsp32(wasm: BufferSource, host: Esp32Host): Promise<{ setup(): void; loop(): void }>;
export function runFor(engine, ms: number, clock: VirtualClock): void; // golden test helper
```

- SimBus menyimpan mode dan level pin board, PWM per pin, serta memanggil model komponen.
- SimEvent: `{t:'state', parts: Record<id, PartState>}`, `{t:'serial', text}`, `{t:'bt', text}`, `{t:'telegram', chat, text}`, `{t:'warn', message}`, `{t:'error', message}`.

API tiruan (header di `compiler/esp32-sdk`) memanggil import `env`:
- GPIO dan ADC: `pin_mode`, `pin_write`, `pin_read`, `adc_read`, `pwm_set(pin, freq, dutyFrac*1e4)`.
- Waktu: `clock_us`, `sleep_us`.
- `pulse_in(pin, level, timeout)`, `tone_set`.
- Serial: `serial_write`, `serial_avail`, `serial_read`.
- Bluetooth: `bt_begin`, `bt_write`, `bt_avail`, `bt_read`.
- WiFi dan Telegram: `wifi_begin`, `wifi_status`, `tg_send`, `tg_poll`, `tg_get`.
- `unsupported(msgPtr,len)`.

`pinMode(34..39, OUTPUT)` menghasilkan event `warn` "GPIO34 hanya input".

- [ ] Tes golden memakai wasm hasil kompilasi T4:
  - Blink D2: level 1 di t=0, level 0 di t=1000 ms.
  - `Serial.println` menghasilkan teks.
  - BluetoothSerial menerima `'F'` dari inputs, lalu IN1=1 dan IN2=0.
  - Telegram: `sendMessage` menghasilkan event dengan teks.
  - Loop ketat 100 ms virtual: event state terkirim kurang dari 10 kali.
- [ ] Commit `feat: mesin esp32 wasm`.

### Task 6: Model komponen

**Produces:** `stepModels(c, netlist, bus, tUs): Record<partId, PartState>` dan `pulseInFor(pin, ...)` untuk HC-SR04.
- LED `on` = anoda 1 dan katoda 0.
- Servo `angle` dari lebar pulsa (500–2400 µs → 0–180°).
- HC-SR04: ECHO selebar `jarak_cm × 58 µs` setelah TRIG ≥ 10 µs.
- L298N:
  - Motor A = (IN1, IN2), motor B = (IN3, IN4).
  - Motor hanya bergerak jika 12V bernilai 1 dan ground bersama terpenuhi.
  - ENA/ENB dianggap jumper terpasang.
  - Motor `speed` bernilai -1, 0, atau 1.
- Buzzer `on`.
- Tombol menurut `inputs.pressed`.
- Potensiometer: wiper = nilai slider 0..1 dikali tegangan ujung.

- [ ] Tes: pin di kode ≠ pin rangkaian membuat LED tetap mati (Review Focus 4).
- [ ] Commit `feat: model komponen`.

### Task 7: Mesin AVR (avr8js)

**Produces:** `createAvr(hex: string, host, mcu: 'uno'|'atmega328p')` dengan `run(ms)`.
- Port B/C/D dipetakan ke pin Uno (D0–7=PD, D8–13=PB0–5, A0–5=PC) atau ke pin DIP.
- USART0 menjadi event serial.
- ADC mengambil nilai dari bus (potensiometer).
- `cpu.addClockEvent` dipakai untuk pulsa ECHO.
- Lebar pulsa servo diukur dari stempel siklus perubahan pin.
- Pacing real-time memakai `setTimeout` per potongan 4 ms; pesan diproses di antara potongan.

- [ ] Tes golden dengan hex T4:
  - RK-012 dengan jarak 10 cm: servo ≈ 90° pada t=200 ms.
  - RK-012 dengan jarak 100 cm: servo 0°.
  - Blink D13.
  - Potensiometer 50%: PWM D9 dengan duty ≈ 0.5.
  - AVR register: PB5 berkedip 500 ms.
- [ ] Commit `feat: mesin avr8js`.

### Task 8: UI simulator

**Files:** `src/simulator/{Simulator.tsx,Workbench.tsx,Palette.tsx,WireForm.tsx,CodeEditor.tsx,SerialMonitor.tsx,PhonePanel.tsx,TelegramPanel.tsx,InputsPanel.tsx,Warnings.tsx,useEngine.ts,compileClient.ts,storage.ts}`; `src/pages/simulator.astro`.

Perilaku:
- `/simulator/?proyek=<slug>` memuat rangkaian dan kode proyek. Tanpa parameter, ditampilkan pemilih proyek.
- Papan kerja:
  - Part bisa digeser dengan mouse, atau dengan keyboard (panah) saat terpilih.
  - Klik pin lalu klik pin lain untuk memasang kabel. Klik kabel lalu tekan Delete untuk melepas.
  - Palet menambah part.
  - `WireForm` (dua `<select>` pin dan warna) adalah alternatif yang aksesibel.
  - Perubahan disimpan di `localStorage` per proyek, dengan tombol "Kembalikan ke bawaan".
- Jalankan:
  1. Validasi; peringatan tampil tetapi tidak memblokir.
  2. Kompilasi: kode bawaan memakai `public/compiled`; kode yang diubah memakai cache IndexedDB atau server.
  3. Worker berjalan.
- Hentikan = `terminate`. Mengubah rangkaian saat berjalan otomatis menghentikan simulasi dan menampilkan "Rangkaian berubah, jalankan ulang."
- Panel yang tampil hanya jika dipakai kode (regex include):
  - Serial Monitor (selalu tampil).
  - HP virtual untuk `BluetoothSerial`: tombol ▲ ▼ ◀ ▶ ■ mengirim F/B/L/R/S, plus kolom teks.
  - Telegram virtual untuk `UniversalTelegramBot`.
  - Masukan: slider jarak HC-SR04 dan slider potensiometer.
  - Tombol di papan bisa ditekan dengan klik tahan atau Spasi.
- Editor CodeMirror 6 (`cpp` atau `python`), tema gelap sesuai `--c-editor`.
- Halaman proyek: tombol "Buka di simulator" aktif untuk proyek yang punya hasil kompilasi.

- [ ] Tes unit: `storage` round-trip; `compileClient` memakai cache, menampilkan status "Menyalakan…" setelah 3 detik, dan memberi error saat server mati.
- [ ] Tes e2e:
  - RK-030: Jalankan, tekan tombol, LED menyala, Serial berisi "Tombol ditekan".
  - RK-031: HP virtual ▲ membuat motor `speed` = 1.
  - RK-034: geser jarak 10 cm, Telegram menerima pesan.
  - RK-012: Uno servo terangkat.
  - Ubah rangkaian saat berjalan: simulasi berhenti.
  - axe bersih; tidak ada scroll horizontal di 375px.
- [ ] Commit `feat: halaman simulator`.

### Task 9: Konten proyek dan precompile

Proyek baru (format sama dengan RK-012, notes per baris, rangkaian akurat):
- RK-030 ESP32 "LED dan tombol": LED+220Ω di D4; tombol di D18 dengan `INPUT_PULLUP`; Serial.
- RK-031 ESP32 "Mobil RC lewat Bluetooth":
  - L298N IN1–IN4 di D25/D26/D27/D33.
  - Motor A di OUT1/OUT2, motor B di OUT3/OUT4.
  - Baterai + ke 12V. GND bersama antara ESP32, L298N, dan baterai −.
- RK-034 ESP32 "Alarm jarak ke Telegram":
  - HC-SR04 TRIG D5, ECHO D18 lewat 1k/2k, VCC ke VIN.
  - LED D4 dengan 220Ω, buzzer D19.
  - Bot Telegram dengan token contoh `"TOKEN_BOT_ANDA"`.
- RK-010 Uno "LED berkedip": LED+220Ω di D8 dan LED onboard D13.
- RK-013 Uno "Dimmer LED dengan potensiometer": A0 ke ~9.
- RK-040 ATmega328P "Lampu kedip dengan register":
  - Osilator internal 8 MHz, LED di PB5 (pin 19) lewat 220Ω.
  - Reset pull-up 10k. Catu 5V ke VCC/AVCC, GND pin 8 dan 22.
- RK-050 Pi "LED berkedip dengan gpiozero": GPIO17 (pin 11) lewat 220Ω, GND pin 9.
- RK-051 Pi "Tombol dan LED dengan RPi.GPIO": tombol GPIO27 (pin 13) dengan pull-up internal, LED GPIO17.

Tugas:
- `scripts/precompile.mjs` memakai `compiler/compile.mjs` untuk menulis `public/compiled/<slug>.(wasm|hex)` dan `manifest.json {slug: {hash, format}}`.
- [ ] Tes: hash manifest = sha256 sumber untuk setiap proyek non-Python. Gagal dengan pesan "jalankan npm run precompile" jika tidak cocok.
- [ ] Tes: `loadProject` untuk semua proyek, dan validasi rangkaian sesuai T3.
- [ ] Commit `feat: proyek tahap 1–3 dan precompile`.

### Task 10: Mesin Raspberry Pi (Pyodide)

**Produces:** `createPi(host)` dengan `run(source)`.
- `fake_gpio.py` menyediakan:
  - `RPi.GPIO`: `setmode`, `setup`, `output`, `input`, `cleanup`, `PUD_UP`, `BCM`, `BOARD`.
  - `gpiozero`: `LED`, `Button`, `PWMLED`; `on`, `off`, `toggle`, `blink`, `is_pressed`, `when_pressed` disimulasikan dengan polling.
  - `time.sleep` di-monkeypatch ke `clock.sleepUs`.
- Nomor BCM dipetakan ke pin fisik lewat data `rpi4b.ts`.
- `scripts/copy-pyodide.mjs` menyalin aset Pyodide ke `public/pyodide/` (git-ignored). Dijalankan di `prebuild` dan `predev`.
- [ ] Tes golden (Node + pyodide):
  - RK-050: GPIO17 bernilai 1 lalu 0 setelah 1 detik.
  - RK-051: pressed membuat LED 1.
  - Modul tak dikenal menghasilkan error berbahasa Indonesia.
- [ ] Commit `feat: mesin raspberry pi`.

### Task 11: Dokumentasi dan deploy

- README: server kompilasi (Docker lokal, langkah membuat Space HF), variabel `PUBLIC_COMPILE_URL`, daftar API yang didukung, `npm run precompile`.
- Halaman `/simulator/dukungan/` berisi daftar API dan library yang didukung per board (spec §10).
- [ ] Commit `docs: server kompilasi, dukungan API, deploy`.
