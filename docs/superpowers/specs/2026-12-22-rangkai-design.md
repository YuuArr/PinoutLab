# Rangkai — Desain Situs Belajar Mikrokontroler

Tanggal: 22 Desember 2026
Status: draf, menunggu persetujuan
Mockup: https://claude.ai/artifact/QxqEADHmPQhdFSxqePPLPP (Beranda, Halaman proyek, Simulator ESP32)

> "Rangkai" adalah nama kerja. Nama akhir belum diputuskan.

---

## 1. Maksud dan alasan

Mahasiswa teknik sering langsung diberi tugas membuat alat (ESP32, Arduino, AVR, Raspberry Pi) tanpa penjelasan dasar. Pemilik proyek mengalaminya sendiri:

- Baru lulus SMA dan belum paham mikrokontroler sama sekali.
- Materi kuliah tidak menjelaskan konsepnya.
- Kode dari internet hanya untuk disalin. Alasan setiap baris tidak pernah dijelaskan, jadi belajarnya lewat coba-coba.
- Tugas datang tiba-tiba dengan tenggat waktu.

Rangkai adalah situs berbahasa Indonesia yang membuat pengguna bisa **merangkai, memasang kabel, menulis kode, menjalankan, dan melihat alatnya bekerja** di browser. Setiap baris kode dijelaskan. Ilustrasi board dan komponennya dibuat **sama dengan aslinya sampai ke urutan dan label pin**, supaya rangkaian dari simulator bisa langsung dipindahkan ke alat sungguhan.

Situs ini juga menjadi **portofolio** pemiliknya untuk melamar sebagai **web developer** dan **engineer IoT**. Situs dibangun dan dijalankan sendiri oleh pemiliknya, dengan biaya nol.

## 2. Pengguna

1. **Mahasiswa yang dikejar tugas.** Datang membawa tugas tertentu ("palang pintu otomatis minggu depan") dan perlu proyek yang mirip, lengkap dengan penjelasannya.
2. **Orang awam atau penghobi.** Ingin belajar dari nol, tanpa tenggat, dan kemungkinan tidak punya board.

## 3. Tujuan, bukan tujuan, dan anti-tujuan

**Tujuan**
- Satu situs, dua pintu masuk: *"Saya punya tugas"* (mencari proyek) dan *"Belajar dari nol"* (jalur bertahap). Keduanya memakai isi yang sama dengan urutan berbeda.
- Halaman proyek berisi: komponen, rangkaian akurat dan tabel sambungan, kode dengan penjelasan per baris dan saran "coba ubah", link ke konsep kecil (3–5 menit), serta versi untuk board lain.
- Simulator di browser, dengan mesin yang disesuaikan per board (lihat §5). Pengguna bebas mengubah kode bawaan dan menjalankannya lagi.
- ESP32: sensor, aktuator, **HP virtual** (remote Bluetooth lewat `BluetoothSerial`), dan **Telegram virtual** (notifikasi).
- Ilustrasi board dan komponen akurat: urutan pin, label silkscreen, dan tooltip fungsi setiap pin.
- Biaya operasional Rp0.

**Bukan tujuan (untuk saat ini)**
- Akun pengguna, login, forum, dan komentar. Kemajuan belajar disimpan di `localStorage`.
- Telegram dan Bluetooth sungguhan, termasuk meminta token bot pengguna.
- Emulasi WiFi/Bluetooth ESP32 di tingkat radio.
- Kode yang mengakses register ESP32 secara langsung atau bergantung pada timing yang sangat presisi.
- Simulasi listrik analog (arus, tegangan, komponen yang terbakar).

**Anti-tujuan (gagal walaupun secara teknis berjalan)**
- Ilustrasi atau pin yang berbeda dari board asli, sehingga pengguna salah merangkai alat sungguhan.
- Simulasi yang diam-diam berperilaku berbeda dari alat asli tanpa memberi tahu pengguna.
- Kode tanpa penjelasan, yang mengulang masalah awal.
- Tampilan yang terasa generik atau "buatan AI". Arah yang dipilih adalah gaya dokumentasi teknik yang profesional.
- Tagihan yang muncul tiba-tiba.

## 4. Keputusan yang sudah diambil pemilik

- Simulator buatan sendiri (bukan menyematkan Wokwi atau layanan lain).
- Arsitektur **hybrid**: mesin berbeda untuk setiap board.
- Dukungan board: ESP32, Arduino Uno, AVR murni (ATmega328P), dan Raspberry Pi. **ESP32 lebih dulu.**
- Kode setiap proyek sudah disediakan, dan pengguna boleh mengotak-atiknya.
- Server kompilasi di **Hugging Face Spaces** (gratis, tanpa kartu kredit). Kekurangannya diterima: server "tidur" kalau tidak dipakai, sehingga permintaan pertama lambat.
- Gaya visual: profesional dan tenang. Font IBM Plex Sans/Mono, garis 1px, satu aksen tembaga `#B4532A`, latar putih/`#F6F6F4`, sesuai mockup terakhir.
- Ilustrasi board dibuat semirip mungkin dengan aslinya sampai ke pin.

## 5. Pendekatan

### 5.1 Pilihan yang dipertimbangkan

| Pendekatan | Kelebihan | Kekurangan | Keputusan |
|---|---|---|---|
| **A. Hybrid per board** | AVR berjalan sebagai emulasi chip asli, ESP32 cukup realistis untuk API Arduino, Raspberry Pi memakai Python asli | Tiga mesin harus dirawat, dan butuh server kompilasi | **Dipilih** |
| B. Satu mesin simulasi perilaku untuk semua | Berjalan sepenuhnya di browser | Kode register AVR hanya tiruan, berisiko mengajarkan hal yang salah | Ditolak |
| C. Menyematkan Wokwi | Paling cepat | Simulatornya bukan buatan sendiri, jadi lemah sebagai portofolio | Ditolak |

### 5.2 Mesin per board

| Board | Mesin | Kompilasi |
|---|---|---|
| Arduino Uno / ATmega328P | `avr8js` (emulasi CPU AVR asli, MIT) | Server: `arduino-cli` (Arduino) / `avr-gcc` (AVR murni) → `.hex` |
| ESP32 DevKit V1 | **Simulasi perilaku**: kode pengguna dikompilasi ke WebAssembly dengan header API Arduino-ESP32 tiruan (`digitalWrite`, `ledcWrite`, `Serial`, `BluetoothSerial`, library bot Telegram, dll.) yang memanggil fungsi JS untuk menggerakkan komponen | Server: Emscripten → `.wasm` |
| Raspberry Pi 4 | Pyodide (Python di browser) dengan modul tiruan `RPi.GPIO` dan `gpiozero` | Tidak perlu |

**Keputusan saya (perlu dicek):** dulu saya bilang ESP32 akan berjalan "tanpa server". Di desain ini kode ESP32 **dikompilasi di server yang sama**, memakai Emscripten. Alasannya, menulis penafsir C++ di browser itu besar dan rapuh, sedangkan kompilasi memberi C++ yang lengkap. Untuk pengguna tidak ada bedanya, karena kode bawaan setiap proyek sudah dikompilasi lebih dulu dan tetap jalan tanpa server.

### 5.3 Biaya nol

- Kode bawaan setiap proyek dikompilasi saat situs di-build, lalu hasilnya ikut di-deploy sebagai file statis.
- Server hanya dipakai saat pengguna mengubah kode. Hasil kompilasi di-cache berdasarkan hash `(board, kode)`, baik di browser (IndexedDB) maupun di server.
- Saat server sedang tidur, tampilkan status yang jujur: "Menyalakan server kompilasi… (bisa ± 1 menit)".
- Ide untuk nanti (bukan versi pertama): kompilasi AVR langsung di browser memakai clang-wasm, sehingga server tidak diperlukan.

## 6. Arsitektur

```
Browser (situs statis, Cloudflare Pages)
├─ Halaman konten (Astro + MDX): beranda, proyek, konsep, jalur belajar
└─ Simulator (React island)
   ├─ Papan kerja (SVG): board, komponen, kabel, tooltip pin
   ├─ Editor kode (CodeMirror 6) + panel penjelasan baris
   ├─ Panel: HP virtual, Telegram virtual, Serial Monitor
   └─ Mesin (Web Worker):  avr8js | wasm-esp32 | Pyodide
                 │  status pin / event
                 ▼
        Bus sinyal: pin board ⇄ model komponen (LED, servo, HC-SR04, L298N, …)

Server kompilasi (Hugging Face Spaces, Docker)
└─ POST /compile {board, source} → .hex | .wasm | error yang dijelaskan
   arduino-cli + core AVR, avr-gcc, Emscripten + header tiruan ESP32
```

**Pilihan teknologi (keputusan saya, bisa diganti):**
- **Astro + React + TypeScript.** Halaman konten jadi statis dan cepat. Simulatornya berupa komponen React, sesuai portofolio web developer.
- **CodeMirror 6** untuk editor kode.
- **Cloudflare Pages** untuk hosting gratis. Vercel atau GitHub Pages juga bisa.

### 6.1 Data board dan komponen (satu sumber kebenaran)

Setiap board dan komponen didefinisikan dalam satu file data:
- Ukuran fisik dalam mm.
- Posisi setiap pin dalam satuan pitch 2,54 mm.
- Label silkscreen persis seperti di board.
- Fungsi dan peringatan setiap pin, misalnya "GPIO12 — strapping pin, hindari HIGH saat boot" atau "GPIO34–39 input saja".
- Jenis tegangan: 3.3V atau 5V.

Ilustrasi SVG **dibuat dari data ini**, sehingga gambar, tooltip, validasi kabel, dan mesin simulasi tidak pernah saling bertentangan. Generator di mockup (`boards.py`) adalah prototipenya.

**Sumber data pin wajib dicatat** (datasheet atau dokumentasi resmi) untuk setiap board, dan dicocokkan dengan board fisik.

### 6.2 Validasi rangkaian (pembeda utama)

Sebelum simulasi berjalan, rangkaian diperiksa lalu diberi peringatan dalam bahasa sederhana:
- Pin input-saja dipakai sebagai output (GPIO34–39).
- Keluaran 5V masuk ke pin 3.3V ESP32. Contoh: ECHO HC-SR04 tanpa pembagi tegangan.
- LED dipasang tanpa resistor.
- Strapping pin dipakai untuk beban (GPIO0, 2, 12, 15).
- Ground antar-modul belum disatukan, misalnya ESP32 dengan L298N.
- Servo atau motor diberi daya langsung dari pin 5V board, ditandai sebagai peringatan arus.

## 7. Halaman dan alur

1. **Beranda:** pintu masuk tugas (pencarian) dan jalur belajar, galeri board akurat, daftar proyek.
2. **Halaman proyek:** meta (board, tingkat, waktu) → langkah 1–5 (Komponen, Rangkaian, Kode, Jalankan, Otak-atik) → gambar rangkaian dan **tabel sambungan** (dari, ke, warna kabel) → kode dengan penjelasan per baris dan "coba ubah" → konsep terkait → versi untuk board lain.
3. **Simulator:** pemilih board, tombol Jalankan/Hentikan, palet komponen, papan kerja, editor, HP virtual, Telegram virtual, Serial Monitor, dan peringatan validasi.
4. **Konsep:** artikel pendek 3–5 menit dengan satu simulasi mini.
5. **Jalur belajar:** urutan proyek: LED → tombol → sensor → motor/servo → Bluetooth → IoT/notifikasi.

Rincian visual mengikuti mockup. Halaman konsep dan jalur belajar belum punya mockup.

## 8. Tahapan rilis

Setiap tahap harus bisa dipamerkan sendiri.

| Tahap | Isi | Selesai jika |
|---|---|---|
| **0. Fondasi** | Situs Astro, gaya visual, data dan generator board (4 board), halaman proyek statis | Galeri board dan 1 halaman proyek online |
| **1. ESP32** | Papan kerja, kabel, validasi, mesin wasm-ESP32, server kompilasi, HP virtual, Telegram virtual, Serial Monitor | 3 proyek ESP32 berjalan dan bisa diubah |
| **2. Arduino + AVR** | Mesin avr8js, kompilasi `arduino-cli`/`avr-gcc` | 3 proyek Arduino + 1 proyek AVR register berjalan |
| **3. Raspberry Pi** | Pyodide + GPIO tiruan | 2 proyek Python berjalan |

Komponen untuk tahap 1: LED, resistor, tombol, HC-SR04 (dengan pembagi tegangan), servo SG90, L298N + motor TT, buzzer, baterai 2×18650.

## 9. Kualitas dan pengujian

- **Data pin:** tes otomatis yang membandingkan data pin dengan tabel referensi dari datasheet.
- **Mesin:** setiap proyek bawaan punya tes "golden". Kode dijalankan sekian milidetik simulasi, lalu status pin dan keluaran Serial harus sama dengan yang diharapkan.
- **Validasi rangkaian:** tes per aturan, baik untuk kasus yang lolos maupun yang gagal.
- **E2E (Playwright):** buka proyek, Jalankan, lihat LED menyala, ubah angka, jalankan lagi.
- **Aksesibilitas:** kontras 4.5:1, navigasi keyboard, label pada tombol ikon, dan `prefers-reduced-motion`.
- **Server kompilasi:** batas ukuran kode, batas waktu kompilasi, rate limit per IP, kompilasi dalam sandbox (tanpa akses jaringan dan sistem berkas di luar folder kerja), dan pesan error yang diterjemahkan untuk pemula.

## 10. Risiko

| Risiko | Mitigasi |
|---|---|
| Hugging Face Spaces berubah syarat atau tidur terlalu lama | Kode bawaan sudah dikompilasi lebih dulu dan di-cache. Server dibungkus Docker supaya mudah dipindah. |
| Simulasi perilaku ESP32 berbeda dari alat asli | Daftar API dan library yang didukung ditampilkan jelas. API yang tidak didukung menghasilkan error yang menjelaskan, bukan diam-diam salah. |
| Data pin salah | Satu sumber data, tes otomatis, sumber datasheet dicatat, dicek dengan board fisik |
| Cakupan terlalu besar untuk dikerjakan sendiri | Tahapan rilis, dan setiap tahap bisa dipamerkan |
| Server kompilasi disalahgunakan | Sandbox, batas sumber daya, rate limit |

## 11. Diserahkan kepada yang membangun

- Struktur folder, nama komponen, dan manajemen state di React.
- Format file proyek (MDX + JSON rangkaian) dan cara menautkan penjelasan ke baris kode.
- Detail protokol antara Worker mesin dan papan kerja.
- Cara menggambar kabel (tarik dan lepas, snap ke pin) serta model fisik sederhana untuk komponen (servo, motor, jarak HC-SR04 yang bisa digeser pengguna).

## 12. Keputusan yang saya ambil (mohon dicek)

1. ESP32 dikompilasi ke WebAssembly di server yang sama, bukan ditafsirkan di browser (§5.2).
2. Stack: Astro + React + TypeScript + CodeMirror 6, di-hosting di Cloudflare Pages (§6).
3. Tanpa akun di versi pertama. Kemajuan belajar disimpan di `localStorage` (§3).
4. Validasi rangkaian sebagai fitur inti (§6.2).
5. Target jumlah proyek per tahap (§8).
6. Nama kerja "Rangkai".
