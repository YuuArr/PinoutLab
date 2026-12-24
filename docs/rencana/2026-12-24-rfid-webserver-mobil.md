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

## 5. Mobil mikrokontroler (usulan baru, sedang didiskusikan)
- Arena 2D di simulator: mobil bergerak sesuai PWM dua motor (penggerak diferensial lewat L298N).
- Sensor yang dibaca dari arena: sensor garis IR (TCRT5000/array), ultrasonik ke dinding/rintangan.
- Calon proyek: line follower, penghindar rintangan, mobil Bluetooth dari HP, mobil web ESP32.

## Pertanyaan terbuka
- Data absensi: sementara selama simulasi, atau tiru penyimpanan permanen (EEPROM/Preferences)?
- Ide tugas akhir lain dari kampus?
- Proyek ATmega RFID lewat register: dibuat atau dilewati?
- Mobil: jenis tugas, board, bentuk arena, jumlah roda/sensor.
