/** Daftar API yang didukung simulator, per board. Dipakai halaman /simulator/dukungan/. */
export interface SupportGroup {
  title: string;
  items: string[];
}

export interface BoardSupport {
  board: string;
  engine: string;
  groups: SupportGroup[];
  limits: string[];
}

export const SUPPORT: BoardSupport[] = [
  {
    board: 'ESP32 DevKit V1',
    engine: 'Kode C++ dikompilasi ke WebAssembly dengan SDK Arduino-ESP32 tiruan. Waktu berjalan sesuai jam nyata.',
    groups: [
      { title: 'Dasar', items: ['pinMode (INPUT, OUTPUT, INPUT_PULLUP, INPUT_PULLDOWN)', 'digitalWrite, digitalRead', 'analogRead (12 bit, 0–4095, 3.3 V)', 'analogWrite', 'delay, delayMicroseconds, millis, micros', 'pulseIn', 'tone, noTone', 'map, constrain, random'] },
      { title: 'PWM (LEDC)', items: ['ledcSetup, ledcAttachPin, ledcWrite (Arduino-ESP32 2.x)', 'ledcAttach, ledcWrite (Arduino-ESP32 3.x)'] },
      { title: 'Library', items: ['Serial (print, println, printf, available, read)', 'BluetoothSerial → HP virtual', 'WiFi.begin, WiFi.status (tersambung ± 1,5 detik)', 'WiFiClientSecure (setInsecure)', 'UniversalTelegramBot (sendMessage, getUpdates) → Telegram virtual', 'ESP32Servo (attach, write, writeMicroseconds)', 'String', 'Serial2 (RX2 GPIO16, TX2 GPIO17) → board lain'] },
      { title: 'Modul', items: ['Wire (I2C tulis dan baca) di SDA GPIO21, SCL GPIO22', 'LiquidCrystal_I2C → LCD 16x2 alamat 0x27', 'Adafruit_GFX + Adafruit_SSD1306 → OLED 0.96" alamat 0x3C', 'RTClib (RTC_DS3231, DateTime, TimeSpan) → RTC alamat 0x68', 'TM1637Display → 4 digit 7-segmen', 'OneWire + DallasTemperature → DS18B20 (dibaca tingkat tinggi)', 'DHT (DHT11, DHT22)', 'Keypad (makeKeymap, getKey, waitForKey)', 'SPI (SCK GPIO18, MISO GPIO19, MOSI GPIO23) + MFRC522 → pembaca RFID RC522'] },
    ],
    limits: ['Library lain di luar daftar #include di atas ditolak saat kompilasi.', 'Interrupt (attachInterrupt), FreeRTOS task, dan deep sleep belum didukung.', 'GPIO34, 35, 36 (VP), dan 39 (VN) hanya input, seperti di chip asli.'],
  },
  {
    board: 'Arduino Uno R3',
    engine: 'HEX asli dari avr-gcc dan core Arduino AVR 1.8.6, dijalankan emulator ATmega328P (avr8js) pada 16 MHz.',
    groups: [
      { title: 'Dasar', items: ['Semua fungsi core Arduino AVR (pinMode, digitalWrite, analogRead 10 bit, analogWrite di pin ~3, 5, 6, 9, 10, 11, delay, millis, pulseIn, tone)'] },
      { title: 'Library', items: ['Serial (USART0, juga ke board lain lewat D0/D1)', 'Servo 1.2.2', 'Wire (I2C bawaan core, A4 SDA / A5 SCL)', 'SPI (perangkat keras, D13 SCK / D12 MISO / D11 MOSI)'] },
      { title: 'Modul', items: ['LiquidCrystal_I2C → LCD 16x2 alamat 0x27', 'Adafruit_GFX + Adafruit_SSD1306 → OLED 0.96" alamat 0x3C', 'RTClib (RTC_DS3231, DateTime, TimeSpan) → RTC alamat 0x68 (I2C baca)', 'TM1637Display → 4 digit 7-segmen (protokol dua kabel asli)', 'OneWire + DallasTemperature → DS18B20 (protokol 1-Wire asli)', 'DHT (DHT11, DHT22) lewat protokol satu kabel asli', 'Keypad (makeKeymap, getKey, waitForKey)', 'MFRC522 → pembaca RFID RC522 (register SPI asli; baca UID, belum baca/tulis blok)'] },
    ],
    limits: ['Hanya #include pustaka yang tercantum di atas.', 'Gulir perangkat keras OLED (startscroll…) belum menggeser gambar.'],
  },
  {
    board: 'ATmega328P (DIP-28)',
    engine: 'C murni dengan avr-gcc, F_CPU 8 MHz (osilator internal), dijalankan avr8js.',
    groups: [
      { title: 'Header', items: ['avr/io.h (DDRx, PORTx, PINx, register timer dan ADC)', 'util/delay.h (_delay_ms, _delay_us)', 'avr/interrupt.h', 'stdint.h, stdbool.h'] },
      { title: 'Periferal', items: ['SPI perangkat keras (SPCR, SPSR, SPDR) → pembaca RFID RC522 di PB2–PB5'] },
    ],
    limits: ['Chip hanya berjalan bila VCC (pin 7) mendapat 5V dan GND (pin 8) tersambung.', 'Inline assembly (asm) ditolak demi keamanan server.'],
  },
  {
    board: 'Raspberry Pi 4 Model B',
    engine: 'Python 3 (Pyodide) di browser, tanpa server. Dimuat ± 10 MB sekali, lalu disimpan cache browser.',
    groups: [
      { title: 'RPi.GPIO', items: ['setmode (BCM, BOARD), setup (OUT, IN, PUD_UP, PUD_DOWN, initial)', 'output, input, cleanup', 'PWM (start, ChangeDutyCycle, ChangeFrequency, stop)'] },
      { title: 'gpiozero', items: ['LED (on, off, toggle, blink, value, is_lit)', 'PWMLED (value 0–1)', 'Button (is_pressed, when_pressed, when_released, wait_for_press)', 'Buzzer (on, off, beep)', 'MotionSensor (PIR), DigitalInputDevice (when_activated, when_deactivated), OutputDevice, RGBLED'] },
      { title: 'Modul', items: ['adafruit_dht + board (DHT22, DHT11: temperature, humidity)', 'RPLCD.i2c CharLCD (write_string, cursor_pos, clear, create_char) → LCD 0x27', 'w1thermsensor (W1ThermSensor, get_temperature) → DS18B20 di GPIO4', 'tm1637 (TM1637: numbers, number, show, write, brightness, temperature)', 'spidev (SpiDev: open, xfer2, xfer) di SPI0', 'mfrc522 (SimpleMFRC522.read_id, MFRC522 tingkat rendah) → RC522, belum baca/tulis teks blok'] },
      { title: 'Lainnya', items: ['time.sleep, time.time', 'signal.pause', 'print → terminal (Serial Monitor)', 'pustaka standar Python'] },
    ],
    limits: ['GPIO.add_event_detect belum didukung; gunakan polling GPIO.input() di dalam loop.', 'Paket pip (numpy, requests, dll.) belum tersedia.', 'OLED, RTC, dan sensor analog (tanah, gas, api, hujan, level air AO) belum didukung di Raspberry Pi: Pi tidak punya ADC, dan pustaka OLED/RTC Python belum disimulasikan. Gunakan keluaran DO sensor.'],
  },
];

/** Penerjemah di browser: dipakai untuk kode ESP32/Uno/ATmega yang diubah bila server kompilasi tidak ada. */
export const INTERPRETER: BoardSupport = {
  board: 'Penerjemah di browser (tanpa server)',
  engine:
    'Kode bawaan proyek selalu memakai program asli hasil kompilasi. Kode ESP32, Arduino Uno, dan ATmega328P yang Anda ubah dijalankan penerjemah C/C++ di browser bila server kompilasi tidak aktif. Ukuran int, luapan angka, dan pembagian bilangan bulat mengikuti board aslinya (int 16 bit di Uno dan ATmega, 32 bit di ESP32).',
  groups: [
    { title: 'Bahasa', items: ['Tipe: int, long, unsigned, byte, char, bool, float, double, uint8_t–uint64_t, int8_t–int64_t, String, const char*', 'Array (juga 2 dimensi) dan array sebagai parameter', 'Fungsi, rekursi, nilai bawaan parameter, variabel static', 'if, switch, for, while, do-while, break, continue, operator ? :', '#define tanpa parameter, enum, const'] },
    { title: 'Arduino', items: ['Semua fungsi Dasar ESP32 dan Uno di atas, termasuk ledc* di ESP32', 'Serial, Serial2 (ESP32), BluetoothSerial, WiFi, WiFiClientSecure, UniversalTelegramBot, Servo / ESP32Servo',
      'Wire, LiquidCrystal_I2C, DHT, Keypad, SPI + MFRC522 (baca UID)', 'Adafruit_SSD1306 (gambar dan teks), RTClib (RTC_DS3231, DateTime, TimeSpan), TM1637Display, OneWire + DallasTemperature', 'F("teks"), __DATE__, __TIME__, &Wire / &oneWire', 'String (length, substring, indexOf, toInt, toFloat, trim, replace, dll.)', 'bitRead, bitSet, bitClear, bitWrite, lowByte, highByte, sq, sqrt, pow, sin, cos'] },
    { title: 'ATmega328P (C murni)', items: ['DDRB/C/D, PORTB/C/D, PINB/C/D beserta nama bit (PB5, DDB5, PORTD2, PIND2, …)', '_BV, _delay_ms, _delay_us'] },
  ],
  limits: [
    'Belum didukung: class/struct buatan sendiri, pointer (kecuali teks const char* dan &objek), referensi (&), template, makro dengan parameter, goto.', 'DateTime: operator + / - dan getTextBounds() OLED belum didukung penerjemah.',
    'Interrupt (attachInterrupt, ISR, sei) dan register AVR selain DDRx/PORTx/PINx belum didukung; gunakan polling di dalam perulangan.',
    'Waktu bisa sedikit berbeda dari chip asli (beberapa mikrodetik per perintah).',
    'Kesalahan saat berjalan (pembagian dengan nol, indeks array di luar batas, rekursi tanpa akhir) menghentikan simulasi dengan nomor baris.',
  ],
};

export const COMPONENTS = [
  'LED 5 mm (menyala sesuai arus; kecerahan mengikuti PWM)',
  'Resistor (dihitung sebagai hambatan seri)',
  'Tombol tekan 6 mm (tahan klik atau Spasi)',
  'Buzzer aktif',
  'Potensiometer (slider 0–100%)',
  'HC-SR04 (slider jarak 2–400 cm; tanpa pantulan = 38 ms)',
  'Servo SG90 (500–2400 µs = 0–180°)',
  'Driver motor L298N + motor TT (butuh catu 12V dan ground bersama)',
  'DHT22 (slider suhu dan kelembapan; dibaca lewat protokol satu kabel, jeda minimal 2 detik)',
  'Modul LDR (slider cahaya; AO analog, DO LOW saat terang)',
  'PIR HC-SR501 (tahan tombol = ada gerakan; OUT tetap HIGH 3 detik)',
  'LCD 16x2 I2C (PCF8574, alamat 0x27; teks, karakter buatan, lampu latar)',
  'LED RGB katoda bersama (warna mengikuti PWM tiap kaki)',
  'Seven segment 1 digit katoda bersama',
  'Keypad 4x4 (klik tombolnya)',
  'Joystick KY-023 (slider X/Y, tombol SW)',
  'Relay 1 kanal (aktif HIGH; kontak NO/COM/NC)',
  'Motor stepper 28BYJ-48 + ULN2003 (4096 setengah langkah per putaran; terlalu cepat = macet)',
  'Sensor kelembapan tanah, gas MQ-2, api, hujan (slider 0–100%; AO analog, DO aktif LOW lewat pembanding LM393)',
  'Sensor level air (slider 0–100%; S analog)',
  'DS18B20 probe tahan air (slider −10…100 °C; protokol 1-Wire, 85 °C sebelum konversi pertama)',
  'OLED 0.96" SSD1306 128x64 I2C (alamat 0x3C)',
  'RTC DS3231 (alamat 0x68; jam mulai dari jam komputer Anda, berjalan mengikuti waktu simulasi)',
  'TM1637 4 digit 7-segmen dengan titik dua (CLK/DIO)',
  'Baterai 2×18650, modul catu 5V, jalur daya breadboard',
  'Adaptor USB 5V + kabel: wajib dicolokkan ke soket USB board (atau beri 5V/Vin dari catu daya). Tanpa daya, program tidak berjalan — sama seperti board asli.',
];
