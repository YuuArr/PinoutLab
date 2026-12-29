Pustaka yang ditulis ulang untuk Rangkai dengan API yang sama dengan pustaka populer, supaya kode
dari tutorial umum tetap jalan di simulator dan di board asli:

- `LiquidCrystal_I2C` — sama dengan LiquidCrystal_I2C 1.1.2 (Frank de Brabander).
- `Keypad` — sama dengan Keypad 3.1 (Mark Stanley, Alexander Brevig).
- `DHT` — sama dengan DHT sensor library (Adafruit).

Wire memakai pustaka Wire bawaan core Arduino AVR.
- `OneWire` — sama dengan OneWire 2.3 (Paul Stoffregen), bit-bang lewat register port.
- `DallasTemperature` — sama dengan DallasTemperature 3.9 (Miles Burton) untuk DS18B20.
- `Adafruit_GFX` + `Adafruit_SSD1306` — sama dengan Adafruit GFX 1.11 dan Adafruit SSD1306 2.5
  (bagian yang umum dipakai), dengan font 5x7 milik Rangkai (`rk_font5x7.h`, dibuat oleh
  `scripts/font5x7.py`). Gulir perangkat keras belum disimulasikan.
- `RTClib` — sama dengan RTClib 2.1 (Adafruit) untuk DS3231: DateTime, TimeSpan, RTC_DS3231.
- `TM1637Display` — sama dengan TM1637 1.2 (Avishay Orpaz).
- `SPI` — SPI perangkat keras AVR lewat register SPCR/SPSR/SPDR, dengan API SPI 1.0 core Arduino AVR (`SPISettings`, `beginTransaction`, `transfer`). `SPI.cpp` hanya berisi objek `SPI`.
- `MFRC522` — ditulis ulang untuk Rangkai dengan API MFRC522 1.4 (GithubCommunity): `PCD_Init`, `PICC_IsNewCardPresent`, `PICC_ReadCardSerial`, `PICC_HaltA`, `PCD_DumpVersionToSerial`, `uid`. Hanya UID 4 byte; baca blok dan autentikasi MIFARE belum didukung.
