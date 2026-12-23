import type { Concept } from './types';

/** Konsep untuk modul dan sensor tingkat Mahir. */
export const MODUL: Concept[] = [
  {
    slug: 'i2c-lcd',
    title: 'I2C dan LCD 16x2',
    category: 'Komunikasi & IoT',
    minutes: 10,
    summary: 'Dua kabel, SDA dan SCL, cukup untuk mengirim teks ke LCD 16x2 lewat modul PCF8574.',
    body: [
      'I2C memakai dua kabel bersama: SDA (data) dan SCL (clock). Banyak perangkat bisa berbagi dua kabel itu karena setiap perangkat punya alamat 7-bit sendiri.',
      'Modul LCD I2C memakai chip PCF8574 di belakang LCD. Alamatnya biasanya 0x27, kadang 0x3F. Library `LiquidCrystal_I2C` mengubah `lcd.print()` menjadi byte I2C untuk chip itu.',
      'Pin I2C: Uno SDA = A4 dan SCL = A5 (juga tersedia di header dekat AREF). ESP32 SDA = GPIO21 dan SCL = GPIO22. Raspberry Pi SDA = GPIO2 (pin 3) dan SCL = GPIO3 (pin 5).',
      'LCD 16x2 punya 2 baris dan 16 kolom. `lcd.setCursor(kolom, baris)` memindah kursor; kolom dan baris dihitung dari 0.',
      '`lcd.createChar(n, pola)` menyimpan sampai 8 karakter buatan sendiri (0..7), misalnya simbol derajat. Tampilkan dengan `lcd.write(byte(n))`.',
      'Di Raspberry Pi, library RPLCD memberi cara yang sama: `CharLCD("PCF8574", 0x27)`, lalu `lcd.cursor_pos = (baris, kolom)` dan `lcd.write_string(teks)`.',
    ],
    examples: [
      { label: 'Arduino C++', code: '#include <Wire.h>\n#include <LiquidCrystal_I2C.h>\n\nLiquidCrystal_I2C lcd(0x27, 16, 2);\n\nvoid setup() {\n  lcd.init();\n  lcd.backlight();\n  lcd.setCursor(0, 1);\n  lcd.print("Halo!");\n}' },
      { label: 'Python (RPLCD)', code: 'from RPLCD.i2c import CharLCD\n\nlcd = CharLCD("PCF8574", 0x27, cols=16, rows=2)\nlcd.cursor_pos = (0, 0)\nlcd.write_string("Halo!")' },
    ],
    pitfalls: [
      'Alamat salah (0x27 vs 0x3F). Layar menyala tetapi kosong; cari alamatnya dengan sketsa I2C scanner.',
      'Teks lama tidak terhapus. Tambahkan spasi di akhir teks yang lebih pendek, atau panggil `lcd.clear()` (lambat, layar berkedip).',
      'Kontras belum diatur. Putar potensiometer biru di modul sampai huruf terlihat.',
    ],
    aliases: ['I2C dan LCD 16x2', 'LCD I2C', 'Komunikasi I2C', 'Karakter buatan sendiri'],
  },
  {
    slug: 'dht22',
    title: 'Sensor suhu dan kelembapan DHT22',
    category: 'Sinyal, sensor & aktuator',
    minutes: 8,
    summary: 'Membaca suhu dan kelembapan udara lewat satu kabel data, dan menangani bacaan yang gagal.',
    body: [
      'DHT22 (AM2302) mengukur suhu -40 sampai 80 °C (±0,5 °C) dan kelembapan 0 sampai 100% RH. Ia mengirim 40 bit lewat satu kabel DATA dengan panjang pulsa yang berbeda untuk bit 0 dan bit 1.',
      'Sensor ini lambat: baca paling cepat sekali setiap 2 detik. Library mengingat bacaan terakhir bila diminta lebih sering.',
      'Arduino dan ESP32: library `DHT` dari Adafruit. `dht.readTemperature()` memberi °C dan `dht.readHumidity()` memberi %. Bila gagal, hasilnya NAN; periksa dengan `isnan()`.',
      'Raspberry Pi: library `adafruit_dht`. Bacaan gagal memunculkan `RuntimeError`, jadi bungkus dengan `try` lalu coba lagi.',
      'Kabel DATA butuh resistor pull-up 10 kΩ ke VCC. Modul DHT22 di papan kecil biasanya sudah memilikinya.',
    ],
    examples: [
      { label: 'Arduino C++', code: '#include <DHT.h>\n\nDHT dht(2, DHT22);\n\nvoid setup() {\n  Serial.begin(9600);\n  dht.begin();\n}\n\nvoid loop() {\n  float suhu = dht.readTemperature();\n  if (!isnan(suhu)) Serial.println(suhu, 1);\n  delay(2000);\n}' },
      { label: 'Python', code: 'import adafruit_dht, board\n\nsensor = adafruit_dht.DHT22(board.D4)\ntry:\n    print(sensor.temperature)\nexcept RuntimeError:\n    print("coba lagi")' },
    ],
    pitfalls: [
      'Membaca setiap 100 ms. Sensor belum siap dan bacaan sering gagal.',
      'Langsung memakai NAN dalam hitungan. Semua hasil ikut menjadi NAN dan layar menampilkan "nan".',
    ],
    aliases: ['Sensor DHT22', 'Sensor suhu dan kelembapan DHT22', 'Menangani bacaan gagal', 'isnan(): bacaan gagal'],
  },
  {
    slug: 'keypad-matriks',
    title: 'Keypad matriks 4x4',
    category: 'Masukan & keluaran',
    minutes: 8,
    summary: '16 tombol hanya butuh 8 pin karena dipindai baris demi kolom.',
    body: [
      'Tombol keypad tersusun dalam 4 baris dan 4 kolom. Setiap tombol menyambungkan satu kabel baris dengan satu kabel kolom.',
      'Library `Keypad` memindai: semua baris diberi pull-up, lalu satu kolom ditarik LOW bergantian. Baris yang ikut LOW menunjukkan tombol yang ditekan.',
      '`makeKeymap(tombol)` memberi tahu library karakter di setiap posisi. `keypad.getKey()` memberi karakter tombol yang baru ditekan, atau 0 (NO_KEY) bila tidak ada.',
      'Urutan pin di array `pinBaris` dan `pinKolom` harus sesuai kabel. Bila tertukar, tombol yang terbaca salah tempat.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'char k = keypad.getKey();\nif (k) {\n  Serial.print("Tombol: ");\n  Serial.println(k);\n}' },
    ],
    pitfalls: [
      'Menunggu dengan `delay()` panjang di `loop()`. Tekanan tombol yang singkat terlewat.',
      'Menyimpan sandi di kode lalu membagikan kodenya. Untuk kunci sungguhan, simpan sandi di EEPROM dan beri batas percobaan.',
    ],
    aliases: ['Keypad matriks 4x4', 'Keypad 4x4', 'Memindai keypad'],
  },
  {
    slug: 'motor-stepper',
    title: 'Motor stepper dan ULN2003',
    category: 'Sinyal, sensor & aktuator',
    minutes: 10,
    summary: 'Memutar motor dengan langkah yang bisa dihitung, sehingga posisinya diketahui tanpa sensor.',
    body: [
      'Motor stepper 28BYJ-48 punya empat kumparan. Menyalakan kumparan dengan urutan tertentu memutar poros sedikit demi sedikit.',
      'Urutan setengah langkah (half-step) memakai 8 pola. Dengan roda gigi di dalamnya, satu putaran penuh butuh sekitar 4096 setengah langkah.',
      'Pin mikrokontroler tidak kuat memberi arus kumparan. Driver ULN2003 menguatkan sinyal IN1..IN4 menjadi arus untuk motor.',
      'Jeda antarlangkah menentukan kecepatan. 28BYJ-48 bekerja baik pada jeda sekitar 2 sampai 20 ms; lebih cepat dari itu motor bergetar tanpa berputar.',
      'Matikan semua kumparan saat motor diam supaya motor dan driver tidak panas.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'const byte URUTAN[8] = {0x8, 0xC, 0x4, 0x6, 0x2, 0x3, 0x1, 0x9};\n\nvoid tulis(byte pola) {\n  for (int i = 0; i < 4; i++)\n    digitalWrite(IN[i], (pola >> (3 - i)) & 1);\n}' },
      { label: 'C (AVR)', code: 'PORTC = URUTAN[fase];\n_delay_ms(2);' },
    ],
    pitfalls: [
      'Memberi daya motor dari pin 5V Uno saat Uno mendapat daya dari USB komputer. Lebih aman pakai catu 5V terpisah dengan GND bersama.',
      'Urutan kabel IN tertukar. Motor hanya bergetar atau berputar tersendat.',
    ],
    aliases: ['Motor stepper', 'Motor stepper dan ULN2003', 'Urutan setengah langkah'],
  },
  {
    slug: 'relay',
    title: 'Relay: saklar listrik besar',
    category: 'Sinyal, sensor & aktuator',
    minutes: 6,
    summary: 'Sinyal kecil dari pin menyalakan beban besar seperti kipas atau kunci pintu lewat kontak terpisah.',
    body: [
      'Relay adalah saklar yang digerakkan elektromagnet. Sisi kendali (VCC, GND, IN) tersambung ke mikrokontroler; sisi kontak (COM, NO, NC) tersambung ke beban.',
      'NO (normally open) terhubung ke COM hanya saat relay aktif. NC (normally closed) terhubung ke COM saat relay tidak aktif.',
      'Modul relay 5V umumnya sudah punya transistor dan dioda pelindung, jadi IN cukup dari pin digital.',
      'Sebagian modul aktif-LOW: relay menyala saat IN = LOW. Periksa label modul atau uji dulu.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'pinMode(RELAY, OUTPUT);\ndigitalWrite(RELAY, HIGH);   // kipas menyala' },
    ],
    pitfalls: [
      'Menyambung listrik PLN 220V tanpa pengalaman. Belajar dulu dengan beban 5V atau 12V; listrik PLN bisa mematikan.',
      'Menyalakan dan mematikan relay terlalu sering. Kontak cepat aus; beri selisih (histeresis) pada batas suhu.',
    ],
    aliases: ['Relay', 'Relay: saklar listrik besar', 'Histeresis'],
  },
  {
    slug: 'sensor-pir',
    title: 'Sensor gerak PIR',
    category: 'Sinyal, sensor & aktuator',
    minutes: 5,
    summary: 'Mendeteksi gerakan manusia dari perubahan panas tubuh, dengan keluaran digital HIGH atau LOW.',
    body: [
      'PIR HC-SR501 membaca perubahan sinar inframerah. Saat ada orang bergerak, OUT menjadi HIGH (3,3V) selama beberapa detik.',
      'Dua potensiometer di modul mengatur jarak deteksi dan lama OUT bertahan HIGH.',
      'Setelah dinyalakan, PIR butuh sekitar 30 sampai 60 detik untuk menyesuaikan diri. Selama itu keluarannya belum bisa dipercaya.',
      'gpiozero punya kelas `MotionSensor` dengan `motion_detected`, `wait_for_motion()`, dan `when_motion`.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'if (digitalRead(PIR) == HIGH) {\n  Serial.println("Ada gerakan");\n}' },
      { label: 'Python', code: 'from gpiozero import MotionSensor\n\npir = MotionSensor(17)\npir.wait_for_motion()\nprint("Ada gerakan")' },
    ],
    pitfalls: [
      'Memasang PIR menghadap jendela atau kipas angin panas. Perubahan suhu membuatnya terpicu sendiri.',
    ],
    aliases: ['Sensor gerak PIR', 'Sensor PIR', 'MotionSensor'],
  },
  {
    slug: 'uart-dua-board',
    title: 'UART: dua board saling bicara',
    category: 'Komunikasi & IoT',
    minutes: 10,
    summary: 'Menyambung TX ke RX dan GND bersama, lalu bertukar baris teks sebagai paket data.',
    body: [
      'UART memakai dua kabel data bersilang: TX board A ke RX board B, dan TX board B ke RX board A. GND kedua board wajib disambung supaya tegangannya punya acuan yang sama.',
      'Kedua sisi harus memakai kecepatan (baud) yang sama, misalnya 9600. Bila berbeda, yang diterima hanya huruf acak.',
      'Uno punya satu UART di D0 (RX) dan D1 (TX), yang juga dipakai kabel USB. ESP32 punya UART kedua: `Serial2.begin(9600, SERIAL_8N1, 16, 17)` memakai RX2 = GPIO16 dan TX2 = GPIO17.',
      'Uno bekerja di 5V, ESP32 di 3,3V. Sinyal TX Uno diturunkan dengan pembagi tegangan 1 kΩ dan 2 kΩ sebelum masuk RX2 ESP32. Sinyal 3,3V dari ESP32 sudah terbaca HIGH oleh Uno.',
      'Cara mudah membuat paket: satu baris teks per pesan, diakhiri `\\n`. Penerima mengumpulkan karakter sampai bertemu `\\n`, lalu memecah isinya dengan `indexOf` dan `substring`.',
    ],
    examples: [
      { label: 'Pengirim (Uno)', code: 'Serial.print("D,");\nSerial.print(suhu, 1);\nSerial.print(",");\nSerial.println(lembap, 1);' },
      { label: 'Penerima (ESP32)', code: 'while (Serial2.available()) {\n  char c = Serial2.read();\n  if (c == \'\\n\') { olah(baris); baris = ""; }\n  else baris += c;\n}' },
    ],
    pitfalls: [
      'Menyambung TX ke TX. Tidak ada yang diterima; TX selalu ke RX lawan.',
      'Lupa GND bersama. Data kadang masuk, kadang kacau.',
      'Mengunggah sketsa ke Uno saat D0/D1 masih tersambung. Lepas kabel RX dulu, lalu pasang lagi setelah unggah.',
    ],
    aliases: ['UART: dua board saling bicara', 'Komunikasi dua board', 'Paket data teks', 'Level tegangan 5V ke 3,3V'],
  },
];
