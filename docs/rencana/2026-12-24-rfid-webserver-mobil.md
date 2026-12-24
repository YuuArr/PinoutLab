# Rancangan: RFID RC522, web server ESP32, dan mobil mikrokontroler

Status: draf diskusi (belum dikerjakan). Sasaran: mahasiswa/SMK yang membuat tugas akhir.
Format: campuran — proyek kecil per modul, lalu proyek besar yang menggabungkannya.

## 1. Modul RFID RC522
- Pembaca kartu 13,56 MHz lewat SPI.
- Di simulator: pilih kartu di panel Masukan (kartu A, B, C, kartu tak dikenal) lalu "tempelkan".
- Didukung di Uno, ESP32, dan Raspberry Pi (library mfrc522).

## 2. Web server ESP32
- ESP32 membuat halaman web (tombol, slider, nilai sensor).
- Halaman tampil di panel "HP" simulator; menekan tombol mengirim permintaan ke ESP32.
- Hanya bisa dibuka di simulator, bukan dari HP sungguhan.

## 3. Proyek kecil (±8)
| Board | Proyek |
|---|---|
| Uno | Baca UID kartu ke Serial; kartu terdaftar → LED hijau, kartu asing → buzzer |
| ESP32 | Kunci pintu RFID + relay; LED dari halaman web; halaman web suhu DHT22; slider web menggerakkan servo |
| Raspberry Pi | Baca kartu RFID dengan Python (mfrc522) |
| ATmega328P | RFID lewat register SPI (opsional, Mahir) |

## 4. Proyek besar gaya tugas akhir
- Absensi RFID (ESP32): RFID + LCD + RTC + buzzer, rekap di halaman web ESP32.
- Smart home (ESP32): relay lampu, DHT22, alarm PIR, servo pintu, dikendalikan dari web.
- Parkir pintar (Uno): RFID membuka palang servo, ultrasonik mendeteksi mobil, LCD sisa slot.
- Setiap proyek besar punya langkah bertahap: rangkai sebagian, uji, tambah modul.

## 5. Mobil mikrokontroler
Keputusan diskusi 24-12-2026:
- Board: ESP32 + L298N, 2 motor DC (penggerak diferensial).
- Arena 2D dengan lintasan siap pakai (editor lintasan menyusul nanti).
- Sensor garis: array 5 sensor IR (bisa untuk logika sederhana dan PID).
- Jenis mobil:
  - Line follower (5 sensor, versi logika if dan versi PID).
  - Penghindar rintangan (ultrasonik, opsional di atas servo yang menoleh).
  - Mobil remote Bluetooth dari panel HP.
  - Penelusur dinding / labirin.
  - Robot sumo (dorong lawan keluar ring; sensor tepi ring + deteksi lawan).
  - Robot pencapit (gripper servo mengambil dan memindahkan benda).
- Model simulasi: kecepatan roda dari PWM dan arah L298N; posisi dan sudut mobil dihitung tiap langkah;
  sensor garis membaca warna lantai di bawahnya; ultrasonik mengukur jarak ke dinding/rintangan terdekat.

Status 24-12-2026 (tahap 1 selesai):
- Arena 2D (240 × 160 cm) dengan 4 lintasan: Oval, Angka 8, Kotak bersiku 90°, Arena rintangan.
- Part baru: sensor garis 5 titik TCRT5000. Regulator 5V L298N kini menjadi sumber daya (servo, sensor).
- Proyek: RK-133 line follower, RK-134 line follower PID, RK-135 penghindar rintangan,
  RK-136 penghindar dengan servo menoleh, RK-137 mobil remote Bluetooth.
- Konsep baru: penggerak diferensial, sensor garis TCRT5000, kendali PID.
- Belum: penelusur dinding/labirin, sumo, pencapit, editor lintasan.

## Keputusan 24-12-2026 (lanjutan)
- Sumo: lawan berupa robot bawaan yang bergerak sendiri dengan pola sederhana.
- Pencapit: dua proyek, satu dikendalikan Bluetooth dari HP, satu otomatis mencari dan membawa benda.
- Absensi RFID: tiru penyimpanan permanen (Preferences di ESP32, EEPROM di Uno), tetap ada setelah reset.
- Proyek ATmega328P RFID lewat register SPI: dibuat (Mahir).
- Urutan: mobil tahap 2 (labirin, sumo, pencapit), lalu RFID, lalu web server, lalu proyek besar.

## Pertanyaan terbuka
- Ide tugas akhir lain dari kampus?
