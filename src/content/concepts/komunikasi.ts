import type { Concept } from './types';

export const KOMUNIKASI: Concept[] = [
  {
    slug: 'serial',
    title: 'Komunikasi Serial dan teks berformat',
    category: 'Komunikasi & IoT',
    minutes: 5,
    summary: 'Mengirim dan menerima teks antara board dan komputer lewat kabel USB, termasuk printf dan format %.',
    body: [
      '`Serial.begin(9600)` membuka jalur serial dengan kecepatan 9600 baud. Serial Monitor di komputer harus diatur ke angka yang sama, kalau tidak teks tampil sebagai huruf acak.',
      '`Serial.print` mengirim teks tanpa pindah baris, `Serial.println` menambahkan baris baru. Ini cara termudah melihat isi variabel saat program berjalan.',
      'Untuk membaca, periksa dulu `Serial.available()` (jumlah byte yang menunggu), lalu ambil dengan `Serial.read()` (satu karakter) atau `Serial.readStringUntil(\'\\n\')` (satu baris).',
      'ESP32 punya `Serial.printf("Sudut %d, volt %.2f\\n", sudut, volt)` untuk menyusun teks berformat. Uno tidak punya `Serial.printf`; gabungkan beberapa `Serial.print` sebagai gantinya.',
      'Python memakai format serupa: `"Sudut %d derajat" % sudut`, atau f-string `f"Sudut {sudut} derajat"`. `%d` untuk bilangan bulat, `%.1f` untuk pecahan satu angka di belakang koma, `%%` untuk tanda persen.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'void setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  if (Serial.available()) {\n    String perintah = Serial.readStringUntil(\'\\n\');\n    perintah.trim();\n    Serial.print("Diterima: ");\n    Serial.println(perintah);\n  }\n}' },
      { label: 'ESP32', code: 'Serial.printf("ADC %4d = %.2f V\\n", nilai, nilai * 3.3 / 4095);' },
      { label: 'Python', code: 'duty = 7.3\nprint("Duty %.1f%%" % duty)      # Duty 7.3%\nprint(f"Duty {duty:.1f}%")' },
    ],
    pitfalls: [
      'Baud di Serial Monitor berbeda dengan `Serial.begin`. Teks muncul sebagai simbol aneh.',
      'Membandingkan perintah tanpa `trim()`. Serial Monitor bisa mengirim karakter akhir baris yang ikut tersimpan, sehingga "merah" tidak sama dengan "merah\\r".',
    ],
    aliases: ['Komunikasi Serial', 'Membaca Serial', 'printf', 'Format teks dengan %'],
  },
  {
    slug: 'string-dan-karakter',
    title: 'String, karakter, dan perintah teks',
    category: 'Dasar program',
    minutes: 5,
    summary: 'Menyimpan, membandingkan, dan mengubah teks serta satu karakter menjadi angka.',
    body: [
      'Satu karakter ditulis dengan petik tunggal (`\'A\'`) dan disimpan sebagai angka kode ASCII. Teks ditulis dengan petik dua (`"halo"`).',
      'Di C murni, teks adalah array `char` yang diakhiri karakter nol `\'\\0\'`. `const char* kode = ".-";` menunjuk ke teks tetap. Untuk membandingkan dua teks C pakai `strcmp(a, b) == 0`.',
      'Arduino menyediakan kelas `String` yang lebih mudah: bisa digabung dengan `+` dan dibandingkan dengan `==`, misalnya `if (perintah == "merah")`.',
      'Perintah satu huruf (misalnya F untuk maju, B untuk mundur) lebih ringan daripada kata. Baca satu `char`, lalu pilih aksi dengan `switch`.',
      'Karakter angka bisa diubah menjadi bilangan dengan `c - \'0\'`: karakter `\'7\'` dikurangi `\'0\'` menghasilkan 7. Untuk teks utuh pakai `teks.toInt()`.',
    ],
    examples: [
      { label: 'Arduino C++', code: "char c = SerialBT.read();\nswitch (c) {\n  case 'F': maju();     break;\n  case 'B': mundur();   break;\n  case 'S': berhenti(); break;\n}\n\nif (c >= '0' && c <= '9') {\n  int tingkat = c - '0';           // 0..9\n  ledcWrite(LED, tingkat * 255 / 9);\n}" },
      { label: 'C', code: '#include <string.h>\n\nconst char* sandi = "ABBA";\nif (strcmp(masukan, sandi) == 0) {\n    buka();\n}' },
    ],
    pitfalls: [
      'Membandingkan teks C dengan `==`. Yang dibandingkan alamat memorinya, bukan isinya; hasilnya hampir selalu salah.',
      'Memakai petik dua untuk satu karakter di `switch`: `case "F"` gagal dikompilasi, yang benar `case \'F\'`.',
    ],
    aliases: ['String dan perintah teks', 'String di C', 'Karakter dan string', 'Membandingkan String', 'Perintah satu huruf', 'Karakter angka ke bilangan'],
  },
  {
    slug: 'bluetooth-serial',
    title: 'Bluetooth Serial di ESP32',
    category: 'Komunikasi & IoT',
    minutes: 5,
    summary: 'Mengendalikan ESP32 dari HP Android lewat Bluetooth, dengan cara baca-tulis yang sama seperti Serial.',
    body: [
      'ESP32 versi asli (termasuk ESP32 DevKit V1) punya Bluetooth Classic. Library `BluetoothSerial` membuatnya tampil sebagai port serial nirkabel.',
      '`SerialBT.begin("NamaAlat")` menyalakan Bluetooth dengan nama yang terlihat di HP. Setelah dipasangkan (pairing), data dibaca dengan `SerialBT.available()` dan `SerialBT.read()`, sama seperti `Serial`.',
      'Di HP Android, pakai aplikasi terminal Bluetooth seperti "Serial Bluetooth Terminal" untuk mengirim huruf atau angka.',
    ],
    examples: [
      { label: 'ESP32', code: '#include <BluetoothSerial.h>\n\nBluetoothSerial SerialBT;\n\nvoid setup() {\n  SerialBT.begin("Lampu-Kamar");\n  pinMode(2, OUTPUT);\n}\n\nvoid loop() {\n  if (SerialBT.available()) {\n    char c = SerialBT.read();\n    if (c == \'1\') digitalWrite(2, HIGH);\n    if (c == \'0\') digitalWrite(2, LOW);\n  }\n}' },
    ],
    pitfalls: [
      'iPhone tidak mendukung Bluetooth Classic serial (SPP). Proyek ini hanya bisa dikendalikan dari Android atau laptop.',
      'ESP32-S3, ESP32-C3, dan ESP32-C6 tidak punya Bluetooth Classic, hanya BLE. `BluetoothSerial` tidak bisa dipakai di sana.',
    ],
    aliases: ['Bluetooth Serial', 'Bluetooth Serial di ESP32'],
  },
  {
    slug: 'wifi-esp32',
    title: 'Wi-Fi di ESP32',
    category: 'Komunikasi & IoT',
    minutes: 5,
    summary: 'Menyambungkan ESP32 ke jaringan Wi-Fi supaya bisa mengirim data ke internet.',
    body: [
      '`WiFi.begin(nama, sandi)` mulai menyambung ke router. Prosesnya butuh beberapa detik, jadi program menunggu sampai `WiFi.status() == WL_CONNECTED`.',
      'Setelah tersambung, ESP32 mendapat alamat IP dari router (`WiFi.localIP()`) dan bisa membuka koneksi HTTPS, misalnya ke server Telegram.',
      'Simpan nama dan sandi Wi-Fi sebagai konstanta di awal program supaya mudah diganti.',
    ],
    examples: [
      { label: 'ESP32', code: '#include <WiFi.h>\n\nconst char* WIFI_NAMA  = "NamaWiFi";\nconst char* WIFI_SANDI = "SandiWiFi";\n\nvoid setup() {\n  Serial.begin(115200);\n  WiFi.begin(WIFI_NAMA, WIFI_SANDI);\n  while (WiFi.status() != WL_CONNECTED) {\n    delay(500);\n    Serial.print(".");\n  }\n  Serial.println(WiFi.localIP());\n}' },
    ],
    pitfalls: [
      'ESP32 hanya bisa memakai Wi-Fi 2,4 GHz. Jaringan 5 GHz tidak akan pernah tersambung.',
      'Mengunggah kode berisi sandi Wi-Fi asli ke GitHub publik. Hapus dulu atau pindahkan ke file terpisah yang tidak diunggah.',
    ],
    aliases: ['WiFi dan internet', 'WiFi di ESP32'],
  },
  {
    slug: 'web-server-esp32',
    title: 'Web server ESP32',
    category: 'Komunikasi & IoT',
    minutes: 10,
    summary: 'ESP32 menyajikan halaman web sendiri, jadi alat bisa dikendalikan dari browser HP tanpa aplikasi tambahan.',
    body: [
      '`WebServer server(80);` membuat server di port 80, port bawaan alamat `http://`. Setiap alamat (path) dipasangkan dengan fungsi lewat `server.on("/on", lampuNyala);`. Tulis nama fungsi tanpa tanda kurung.',
      'Fungsi itu menjawab dengan `server.send(kode, jenis, isi)`. Kode 200 berarti berhasil, 404 berarti halaman tidak ada. Jenis `text/html` untuk halaman, `application/json` untuk data, `text/plain` untuk teks biasa.',
      '`server.handleClient()` di `loop()` memeriksa apakah ada permintaan baru. Hindari `delay()` panjang di `loop()`, karena selama itu browser menunggu.',
      'Nilai dari alamat seperti `/servo?sudut=90` atau dari formulir dibaca dengan `server.arg("sudut")`. Hasilnya String, jadi ubah ke angka dengan `.toInt()`.',
      'Tanpa router, `WiFi.softAP(nama, sandi)` membuat ESP32 menjadi access point. HP tersambung langsung ke ESP32 dan membuka `http://192.168.4.1`.',
    ],
    examples: [
      { label: 'ESP32', code: '#include <WiFi.h>\n#include <WebServer.h>\n\nWebServer server(80);\n\nvoid beranda() {\n  server.send(200, "text/html", "<h1>Halo dari ESP32</h1>");\n}\n\nvoid setup() {\n  Serial.begin(115200);\n  WiFi.begin("NamaWiFi", "SandiWiFi");\n  while (WiFi.status() != WL_CONNECTED) delay(500);\n  Serial.println(WiFi.localIP());\n  server.on("/", beranda);\n  server.begin();\n}\n\nvoid loop() {\n  server.handleClient();\n}' },
      { label: 'Membaca argumen', code: 'void aturSudut() {\n  if (!server.hasArg("sudut")) {\n    server.send(400, "text/plain", "sudut belum ada");\n    return;\n  }\n  int sudut = server.arg("sudut").toInt();\n  server.send(200, "text/plain", "OK");\n}' },
    ],
    pitfalls: [
      'Menulis `server.on("/", beranda());` dengan tanda kurung. Itu memanggil fungsinya saat itu juga; yang benar `server.on("/", beranda);`.',
      'Lupa `server.send()` di salah satu cabang if. Browser terus menunggu jawaban.',
      'HP dan ESP32 berada di jaringan WiFi berbeda, sehingga alamat IP tidak bisa dibuka.',
      'Halaman HTML panjang ditulis dengan banyak tanda kutip yang di-escape. Raw string `R"html( ... )html"` lebih mudah dibaca.',
    ],
    aliases: ['Web server ESP32', 'Mode access point (softAP)'],
  },
  {
    slug: 'bot-telegram',
    title: 'Bot Telegram dan token',
    category: 'Komunikasi & IoT',
    minutes: 10,
    summary: 'Membuat bot Telegram, menyimpan tokennya dengan aman, lalu mengirim dan menerima pesan dari ESP32.',
    body: [
      'Buka Telegram, cari akun resmi @BotFather, kirim `/newbot`, lalu ikuti petunjuk untuk memberi nama. BotFather memberi token: kunci rahasia berbentuk angka, titik dua, lalu deretan huruf.',
      'Bot hanya bisa mengirim pesan ke orang yang sudah lebih dulu mengirim pesan ke bot itu. Chat ID adalah nomor percakapan tujuan; salah satu caranya didapat dari bot seperti @userinfobot.',
      'Di ESP32, library `UniversalTelegramBot` bersama `WiFiClientSecure` mengurus koneksi HTTPS. `bot.sendMessage(chatId, teks)` mengirim pesan, dan `bot.getUpdates()` mengambil pesan masuk untuk dibaca sebagai perintah.',
      'Di contoh proyek Rangkai, token ditulis sebagai `TOKEN_BOT_ANDA`. Ganti dengan tokenmu sendiri hanya di salinan kode yang ada di komputermu.',
    ],
    examples: [
      { label: 'ESP32', code: '#include <WiFiClientSecure.h>\n#include <UniversalTelegramBot.h>\n\nconst char* BOT_TOKEN = "TOKEN_BOT_ANDA";\nconst char* CHAT_ID   = "ID_CHAT_ANDA";\n\nWiFiClientSecure klien;\nUniversalTelegramBot bot(BOT_TOKEN, klien);\n\nvoid setup() {\n  // ... sambung Wi-Fi dulu ...\n  klien.setCACert(TELEGRAM_CERTIFICATE_ROOT);\n  bot.sendMessage(CHAT_ID, "ESP32 menyala!", "");\n}' },
    ],
    pitfalls: [
      'Membagikan token di grup, tangkapan layar, atau GitHub. Siapa pun yang memegang token bisa mengendalikan bot; bila bocor, minta token baru lewat `/revoke` di BotFather.',
      'Memanggil `getUpdates` terus-menerus tanpa jeda. Server Telegram bisa membatasi permintaan; cek setiap 1 sampai 2 detik sudah cukup.',
      'Lupa memeriksa chat ID pengirim perintah. Tanpa pemeriksaan, orang lain yang menemukan bot bisa menyalakan lampumu.',
    ],
    aliases: ['Bot Telegram', 'Bot Telegram dan token', 'Membuat bot Telegram'],
  },
  {
    slug: 'spi',
    title: 'Antarmuka SPI',
    category: 'Komunikasi & IoT',
    minutes: 8,
    summary: 'Bus serial cepat empat kabel: SCK, MOSI, MISO, dan satu kabel pilih chip untuk setiap perangkat.',
    body: [
      'SPI memakai satu master (board) dan satu atau lebih slave (modul). Master membuat detak di SCK, mengirim bit lewat MOSI, dan menerima bit lewat MISO pada saat yang sama.',
      'Setiap modul punya kabel pilih chip sendiri (CS, SS, atau SDA di RC522). Kabel ini aktif LOW: modul hanya mendengarkan saat pinnya LOW.',
      'Pin SPI perangkat keras tetap: Uno memakai D13 (SCK), D12 (MISO), D11 (MOSI). ESP32 memakai GPIO18, 19, 23. Raspberry Pi memakai SPI0 di pin 23, 21, 19, dengan CE0 di pin 24.',
      'Setiap byte yang dikirim selalu ditukar dengan satu byte yang diterima. Untuk membaca, master mengirim byte pengisi seperti `0x00`.',
    ],
    examples: [
      { label: 'Arduino C++', code: '#include <SPI.h>\n\nSPI.begin();\ndigitalWrite(SS_PIN, LOW);\nbyte balasan = SPI.transfer(0x80 | (0x37 << 1));\nbalasan = SPI.transfer(0x00);\ndigitalWrite(SS_PIN, HIGH);' },
      { label: 'Python', code: 'import spidev\n\nspi = spidev.SpiDev()\nspi.open(0, 0)          # bus 0, CE0\nbalasan = spi.xfer2([0xEE, 0x00])' },
    ],
    pitfalls: [
      'Menukar MOSI dan MISO. Keluaran master (MOSI) harus ke masukan modul dengan nama yang sama, tidak disilang seperti TX/RX UART.',
      'Lupa mengaktifkan SPI di Raspberry Pi. Jalankan sudo raspi-config, lalu Interface Options, SPI.',
    ],
    aliases: ['Antarmuka SPI', 'SPI'],
  },
];
