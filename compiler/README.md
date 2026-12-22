---
title: Rangkai Compiler
emoji: 🔧
colorFrom: gray
colorTo: red
sdk: docker
app_port: 7860
pinned: false
---

# Server kompilasi Rangkai

Mengompilasi kode yang diubah pengguna di simulator. Kode bawaan proyek sudah dikompilasi saat build situs, jadi situs tetap jalan walau server ini tidur.

| Board | Hasil | Toolchain |
|---|---|---|
| `esp32` | WebAssembly | Emscripten + SDK Arduino-ESP32 tiruan (`esp32-sdk/`) |
| `uno` | Intel HEX | avr-gcc + core Arduino AVR 1.8.6 + Servo 1.2.2 |
| `atmega328p` | Intel HEX | avr-gcc, C murni, F_CPU 8 MHz |

## API

`POST /compile` dengan JSON `{ "board": "esp32", "source": "..." }`:
- `200 { ok: true, format: "wasm" | "hex", data: "<base64>", hash }`
- `400 { ok: false, errors: [{ line, message, hint }] }`, pesan dalam bahasa Indonesia
- `413` jika kode lebih dari 64 KiB, `429` jika lebih dari 10 kompilasi per menit per IP

`GET /health` mengembalikan `{ ok: true }`.

## Keamanan

- Kode pengguna hanya dikompilasi, tidak pernah dijalankan.
- `sanitize.mjs` menolak `#include` di luar daftar dukungan, include berbentuk `"..."`/path/makro, `asm`, `.incbin`, `_Pragma`, `#pragma`, `#line`, dan digraph sebelum compiler berjalan.
- Setiap compiler dibatasi 30 detik dan berjalan di folder kerja sementara yang dihapus setelahnya.

## Menjalankan

Lokal (butuh `emscripten gcc-avr avr-libc arduino-core-avr`):

```bash
node server.mjs
```

Docker:

```bash
docker build -t rangkai-compiler . && docker run -p 7860:7860 rangkai-compiler
```

Render (gratis): lihat langkah deploy di README utama repo.

Hugging Face Spaces (Docker Space memerlukan langganan PRO): buat Space baru dengan SDK **Docker**, lalu unggah isi folder `compiler/` ini (termasuk README ini, karena bagian atasnya adalah konfigurasi Space). Setel variabel `ALLOW_ORIGIN` ke domain situs, mis. `https://rangkai.pages.dev`.
