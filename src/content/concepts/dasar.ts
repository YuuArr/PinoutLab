import type { Concept } from './types';

export const DASAR: Concept[] = [
  {
    slug: 'setup-dan-loop',
    title: 'setup() dan loop()',
    category: 'Dasar program',
    minutes: 4,
    summary: 'Dua fungsi wajib di setiap sketch Arduino dan ESP32: satu untuk persiapan, satu lagi untuk pekerjaan yang diulang terus.',
    body: [
      '`setup()` dijalankan satu kali, tepat setelah board mendapat daya atau tombol RESET ditekan. Di sinilah kamu mengatur mode pin dengan `pinMode`, memulai `Serial.begin`, atau menyambung ke Wi-Fi.',
      '`loop()` dijalankan berulang-ulang tanpa henti selama board menyala. Begitu baris terakhirnya selesai, mikrokontroler langsung kembali ke baris pertama `loop()`.',
      'Mikrokontroler tidak punya sistem operasi yang "menutup program". Program berjalan selamanya, jadi semua pekerjaan berulang ditaruh di `loop()`.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'void setup() {\n  pinMode(13, OUTPUT);   // sekali saja\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH); // diulang terus\n  delay(500);\n  digitalWrite(13, LOW);\n  delay(500);\n}' },
    ],
    pitfalls: [
      'Menaruh `pinMode` atau `Serial.begin` di dalam `loop()`. Programnya tetap jalan, tetapi pekerjaan persiapan diulang sia-sia ribuan kali.',
      'Menghapus `setup()` karena "tidak ada isinya". Kedua fungsi wajib ada walau kosong, kalau tidak kompilasi gagal.',
    ],
    aliases: ['setup() dan loop()'],
  },
  {
    slug: 'digitalwrite-dan-delay',
    title: 'digitalWrite dan delay',
    category: 'Masukan & keluaran',
    minutes: 5,
    summary: 'Cara menyalakan dan mematikan pin keluaran, lalu menunggu sejenak.',
    body: [
      'Sebelum dipakai sebagai keluaran, pin diatur dengan `pinMode(pin, OUTPUT)`. Setelah itu `digitalWrite(pin, HIGH)` memberi tegangan penuh pada pin (5V di Uno, 3,3V di ESP32) dan `digitalWrite(pin, LOW)` membuatnya 0V.',
      '`delay(ms)` menghentikan program selama sekian milidetik. `delay(1000)` berarti satu detik.',
      'Selama `delay` berjalan, board tidak mengerjakan hal lain: tombol yang ditekan saat itu tidak terbaca. Untuk program yang harus tetap responsif, pakai `millis()`.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'const int LED = 8;\n\nvoid setup() {\n  pinMode(LED, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(LED, HIGH);\n  delay(1000);\n  digitalWrite(LED, LOW);\n  delay(1000);\n}' },
    ],
    pitfalls: [
      'Lupa `pinMode(pin, OUTPUT)`. Pin masih berupa masukan, sehingga LED hanya menyala sangat redup.',
      'Memakai `delay` panjang di program yang juga membaca tombol. Tombol terasa "tidak mempan".',
    ],
    aliases: ['digitalWrite dan delay'],
  },
  {
    slug: 'fungsi-sendiri',
    title: 'Membuat fungsi sendiri',
    category: 'Dasar program',
    minutes: 5,
    summary: 'Membungkus beberapa baris kode menjadi satu nama yang bisa dipanggil berkali-kali, dengan atau tanpa parameter.',
    body: [
      'Fungsi adalah sekumpulan perintah yang diberi nama. Daripada menulis tiga baris `digitalWrite` setiap kali lampu berganti, kamu cukup menulis satu baris pemanggilan fungsi.',
      'Parameter adalah nilai yang dikirim ke fungsi saat dipanggil. Fungsi `nyalakan(merah, kuning, hijau)` bisa menyalakan kombinasi lampu apa pun tergantung nilai yang dikirim.',
      'Di C/C++ jenis nilai yang dikembalikan ditulis di depan nama fungsi (`void` berarti tidak mengembalikan apa-apa). Di Python fungsi dibuat dengan `def`.',
      'Kata `static` di depan fungsi C berarti fungsi itu hanya bisa dipakai di file tersebut. Ini kebiasaan rapi pada program AVR yang terdiri dari banyak file.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'void nyalakan(int merah, int kuning, int hijau) {\n  digitalWrite(9, merah);\n  digitalWrite(10, kuning);\n  digitalWrite(11, hijau);\n}\n\nvoid loop() {\n  nyalakan(HIGH, LOW, LOW);  // merah\n  delay(3000);\n  nyalakan(LOW, LOW, HIGH);  // hijau\n  delay(3000);\n}' },
      { label: 'Python', code: 'def nyalakan(merah, kuning, hijau):\n    lampu_merah.value = merah\n    lampu_kuning.value = kuning\n    lampu_hijau.value = hijau\n\nnyalakan(1, 0, 0)' },
      { label: 'C (AVR)', code: 'static void tanda(uint8_t panjang) {\n    PORTB |= (1 << PB0);\n    if (panjang) _delay_ms(600); else _delay_ms(200);\n    PORTB &= ~(1 << PB0);\n}' },
    ],
    pitfalls: [
      'Urutan parameter tertukar saat memanggil. Nilai dikirim sesuai urutan, bukan sesuai nama variabel.',
      'Di Python, lupa titik dua dan indentasi setelah `def`.',
    ],
    aliases: ['Membuat fungsi sendiri', 'Fungsi dengan parameter', 'Fungsi def', 'static function'],
  },
  {
    slug: 'perulangan',
    title: 'Perulangan for dan range()',
    category: 'Dasar program',
    minutes: 5,
    summary: 'Mengulang perintah sebanyak hitungan tertentu, termasuk perulangan di dalam perulangan.',
    body: [
      'Di C/C++ perulangan `for` punya tiga bagian: nilai awal, syarat lanjut, dan langkah. `for (int i = 0; i < 5; i++)` menjalankan isinya untuk i = 0, 1, 2, 3, 4.',
      'Di Python, `for i in range(5)` menghasilkan urutan yang sama. `range(awal, batas, langkah)` tidak pernah menyertakan `batas`: `range(0, 101, 5)` berhenti di 100.',
      'Perulangan bisa diletakkan di dalam perulangan lain. Pada pengirim Morse, perulangan luar mengambil tiap huruf, perulangan dalam mengirim tiap titik dan garis huruf itu.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'int pin[] = {8, 9, 10, 11, 12};\n\nfor (int i = 0; i < 5; i++) {\n  digitalWrite(pin[i], HIGH);\n  delay(100);\n  digitalWrite(pin[i], LOW);\n}' },
      { label: 'Python', code: 'for terang in range(0, 101, 5):   # 0, 5, ..., 100\n    led.value = terang / 100\n    sleep(0.02)\n\nfor huruf in "SOS":\n    for tanda in MORSE[huruf]:\n        kirim(tanda)' },
    ],
    pitfalls: [
      'Menulis `i <= 5` untuk array 5 elemen. Indeks terakhir adalah 4; indeks 5 membaca memori di luar array.',
      'Mengira `range(5)` berisi angka 5. Isinya 0 sampai 4.',
    ],
    aliases: ['Perulangan for', 'range()', 'Perulangan di dalam perulangan'],
  },
  {
    slug: 'array-dan-list',
    title: 'Array, list, dan dictionary',
    category: 'Dasar program',
    minutes: 5,
    summary: 'Menyimpan banyak nilai dalam satu nama variabel dan mengambilnya lewat nomor urut atau kunci.',
    body: [
      'Array di C menyimpan beberapa nilai sejenis berurutan: `int pin[] = {8, 9, 10};`. Elemen pertama ada di indeks 0, jadi `pin[0]` bernilai 8.',
      'Array bisa berisi karakter (`char sandi[] = "ABBA";`) atau teks (`const char* kode[] = {".-", "-..."};`). Kata `const` menandakan isinya tidak akan diubah.',
      'Di Python padanannya adalah list: `pin = [17, 27, 22]`. Slicing `pin[1:3]` mengambil elemen indeks 1 dan 2, dan `pin[::-1]` membalik urutannya.',
      'Dictionary Python menyimpan pasangan kunci dan nilai, misalnya tabel Morse `{"S": "...", "O": "---"}`. Nilai diambil dengan kuncinya: `MORSE["S"]`.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'const int JUMLAH = 5;\nint pin[JUMLAH] = {8, 9, 10, 11, 12};\nconst char* MORSE[] = {".-", "-...", "-.-."};  // A, B, C\n\nint banyak = sizeof(pin) / sizeof(pin[0]);  // 5' },
      { label: 'Python', code: 'pin = [17, 27, 22, 5, 6]\nprint(pin[0])      # 17\nprint(pin[1:3])    # [27, 22]\nprint(pin[::-1])   # dibalik\n\nMORSE = {"S": "...", "O": "---"}\nprint(MORSE["O"])  # ---' },
    ],
    pitfalls: [
      'Mengakses indeks di luar batas. C tidak memberi peringatan; program membaca nilai acak dari memori.',
      'Mengambil kunci yang tidak ada di dictionary Python. Program berhenti dengan `KeyError`; periksa dulu dengan `if huruf in MORSE`.',
    ],
    aliases: ['Array: daftar nilai', 'Array konstanta', 'Array karakter', 'Tabel teks (array string)', 'List dan slicing', 'Dictionary', 'Dictionary Python', 'Array dua dimensi'],
  },
  {
    slug: 'percabangan-if',
    title: 'Percabangan if, else if, else',
    category: 'Dasar program',
    minutes: 4,
    summary: 'Membuat program memilih tindakan berdasarkan kondisi, termasuk ambang batas dan operator ? :.',
    body: [
      '`if` menjalankan blok kode hanya bila kondisinya benar. `else if` memeriksa kondisi berikutnya bila kondisi sebelumnya salah, dan `else` dijalankan bila semua kondisi salah.',
      'Kondisi diperiksa dari atas ke bawah dan hanya satu blok yang dijalankan. Karena itu urutan penting: pada sensor parkir, periksa jarak terdekat lebih dulu.',
      'Ambang batas adalah angka pembatas yang memisahkan dua keadaan, misalnya "kurang dari 20 cm berarti ada mobil".',
      'Operator `kondisi ? a : b` adalah if singkat yang menghasilkan nilai: `int led = jarak < 10 ? MERAH : HIJAU;`.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'if (jarak < 10) {\n  bunyi(100);        // sangat dekat\n} else if (jarak < 30) {\n  bunyi(300);\n} else {\n  noTone(BUZZER);    // aman\n}\n\ndigitalWrite(LED, jarak < 20 ? HIGH : LOW);' },
      { label: 'Python', code: 'if jarak < 10:\n    buzzer.on()\nelif jarak < 30:\n    buzzer.beep(0.1, 0.3)\nelse:\n    buzzer.off()' },
    ],
    pitfalls: [
      'Menulis `if (x = 5)` alih-alih `if (x == 5)`. Satu tanda sama dengan mengubah nilai x dan kondisinya selalu benar.',
      'Memeriksa `jarak < 30` sebelum `jarak < 10`. Jarak 5 cm sudah tertangkap di cabang pertama sehingga cabang "sangat dekat" tidak pernah jalan.',
    ],
    aliases: ['if / else untuk pemula', 'if, else if, else', 'if / else if', 'Operator ? :', 'Operator ? : (if singkat)', 'Ambang batas'],
  },
  {
    slug: 'waktu-millis',
    title: 'Mengukur waktu tanpa delay',
    category: 'Dasar program',
    minutes: 6,
    summary: 'Memakai millis(), time.monotonic(), atau penghitung sendiri untuk stopwatch dan ketukan teratur tanpa menghentikan program.',
    body: [
      '`millis()` mengembalikan jumlah milidetik sejak board menyala. Simpan nilainya saat mulai, lalu kurangkan dengan nilai sekarang untuk mendapat lama waktu: `millis() - mulai`.',
      'Untuk ketukan teratur (misalnya metronom), periksa terus apakah `millis() - terakhir >= interval`. Bila ya, lakukan aksi lalu perbarui `terakhir`. Di antara ketukan, `loop()` tetap bebas membaca tombol.',
      'Tempo dalam BPM diubah menjadi jeda dengan rumus `60000 / bpm` milidetik. 120 BPM berarti satu ketukan setiap 500 ms.',
      'Di Python, `time.monotonic()` mengembalikan detik dalam bentuk pecahan dan tidak pernah mundur meski jam sistem diubah, jadi lebih aman untuk stopwatch daripada `time.time()`.',
      'Pada ATmega328P tanpa library Arduino, waktu bisa diukur dengan menghitung putaran perulangan yang masing-masing berlangsung tetap, misalnya 1 ms dengan `_delay_ms(1)`.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'unsigned long terakhir = 0;\nconst unsigned long JEDA = 500;\n\nvoid loop() {\n  if (millis() - terakhir >= JEDA) {\n    terakhir = millis();\n    digitalWrite(LED, !digitalRead(LED));\n  }\n  // di sini tombol tetap bisa dibaca\n}' },
      { label: 'Python', code: 'from time import monotonic\n\nmulai = monotonic()\ntombol.wait_for_press()\nprint("Reaksi: %.0f ms" % ((monotonic() - mulai) * 1000))' },
    ],
    pitfalls: [
      'Menyimpan `millis()` di variabel `int`. Nilainya meluap setelah sekitar 32 detik; selalu pakai `unsigned long`.',
      'Menulis `if (millis() >= terakhir + JEDA)`. Setelah sekitar 49,7 hari `millis()` kembali ke nol dan bentuk ini gagal, sedangkan bentuk pengurangan tetap benar.',
    ],
    aliases: ['millis(): stopwatch', 'millis() tanpa delay', 'time.monotonic(): stopwatch', 'Mengukur waktu dengan time.time()', 'Mengukur waktu dengan hitungan', 'Detak waktu tanpa delay panjang', 'Penghitung detak', 'BPM dan milidetik'],
  },
  {
    slug: 'bilangan-acak',
    title: 'Bilangan acak',
    category: 'Dasar program',
    minutes: 5,
    summary: 'Membuat angka yang tidak bisa ditebak untuk dadu, uji refleks, dan permainan.',
    body: [
      'Arduino menyediakan `random(min, max)` yang menghasilkan angka dari `min` sampai `max - 1`. Jadi `random(1, 7)` memberi 1 sampai 6 seperti dadu.',
      'Komputer menghasilkan angka "acak semu" dari rumus. Tanpa benih yang berbeda, urutannya sama setiap kali board dinyalakan. `randomSeed(analogRead(A0))` memakai derau pin analog yang tidak tersambung sebagai benih.',
      'Python memakai modul `random`. Berbeda dengan Arduino, `random.randint(1, 6)` menyertakan kedua batas.',
      'Tanpa library, angka acak bisa dibuat dengan LFSR (linear feedback shift register): geser bit dan gabungkan beberapa bit dengan XOR. Cara lain yang sederhana: biarkan penghitung berputar sangat cepat dan ambil nilainya saat tombol ditekan. Lama penekanan manusia tidak bisa ditebak.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'void setup() {\n  randomSeed(analogRead(A0));\n}\n\nint dadu = random(1, 7);       // 1..6\nint jeda = random(2000, 5000); // 2..5 detik' },
      { label: 'Python', code: 'import random\n\ndadu = random.randint(1, 6)    # 1..6\njeda = random.uniform(2, 5)    # 2,0..5,0 detik' },
      { label: 'C (AVR) — LFSR 16-bit', code: 'static uint16_t lfsr = 0xACE1;\n\nuint16_t acak(void) {\n    uint16_t bit = ((lfsr >> 0) ^ (lfsr >> 2) ^ (lfsr >> 3) ^ (lfsr >> 5)) & 1;\n    lfsr = (lfsr >> 1) | (bit << 15);\n    return lfsr;\n}' },
    ],
    pitfalls: [
      'Menulis `random(1, 6)` untuk dadu. Angka 6 tidak akan pernah keluar.',
      'Memakai pin analog yang tersambung ke sensor sebagai benih. Nilainya stabil sehingga hasil acaknya selalu sama.',
    ],
    aliases: ['Bilangan acak', 'Modul random', 'random.randint', 'Angka acak (LFSR)', 'Acak dari lama penekanan'],
  },
  {
    slug: 'variabel-global',
    title: 'Variabel global dan penghitung',
    category: 'Dasar program',
    minutes: 5,
    summary: 'Variabel yang nilainya bertahan di antara putaran loop(), dipakai untuk menghitung kejadian.',
    body: [
      'Variabel yang dibuat di dalam `loop()` diciptakan ulang setiap putaran, jadi nilainya hilang. Variabel yang ditulis di luar semua fungsi (global) tetap menyimpan nilainya selama board menyala.',
      'Penghitung pengunjung memakai variabel global `jumlah` yang ditambah satu (`jumlah++`) setiap kali ada kejadian baru, misalnya sensor mendeteksi orang lewat.',
      'Di Python, fungsi yang ingin mengubah variabel global harus menuliskan `global nama` terlebih dahulu. Tanpa itu, Python membuat variabel lokal baru.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'int jumlah = 0;          // global\n\nvoid loop() {\n  if (adaOrangBaru()) {\n    jumlah++;\n    Serial.println(jumlah);\n  }\n}' },
      { label: 'Python', code: 'tamu = 0\n\ndef bel_ditekan():\n    global tamu\n    tamu += 1\n    print("Tamu ke-%d" % tamu)' },
    ],
    pitfalls: [
      'Menghitung setiap putaran selama sensor aktif, bukan hanya saat baru aktif. Satu orang terhitung ratusan kali; lihat konsep deteksi tepi.',
      'Lupa `global` di fungsi Python. Muncul `UnboundLocalError`.',
    ],
    aliases: ['Variabel global', 'Menghitung kejadian'],
  },
  {
    slug: 'urutan-keadaan',
    title: 'Urutan keadaan (state machine)',
    category: 'Dasar program',
    minutes: 6,
    summary: 'Mengatur program yang punya beberapa tahap, misalnya lampu lalu lintas atau kunci kombinasi, dengan satu variabel keadaan.',
    body: [
      'Banyak alat bekerja bertahap: lampu penyeberangan menunggu tombol, lalu kuning, lalu merah untuk mobil, lalu kembali hijau. Setiap tahap disebut keadaan (state).',
      'Simpan keadaan sekarang di satu variabel. Di setiap putaran `loop()`, periksa keadaan itu dan putuskan apa yang dilakukan serta kapan pindah ke keadaan berikutnya.',
      'Kunci kombinasi juga memakai pola ini. Setiap tekanan tombol disimpan ke array urutan masukan; setelah jumlahnya cukup, array dibandingkan satu per satu dengan sandi yang benar.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'enum Keadaan { MENUNGGU, KUNING, MERAH };\nKeadaan keadaan = MENUNGGU;\n\nvoid loop() {\n  switch (keadaan) {\n    case MENUNGGU:\n      if (digitalRead(TOMBOL) == LOW) keadaan = KUNING;\n      break;\n    case KUNING:\n      lampu(KUNING_PIN); delay(2000);\n      keadaan = MERAH;\n      break;\n    case MERAH:\n      lampu(MERAH_PIN); delay(5000);\n      keadaan = MENUNGGU;\n      break;\n  }\n}' },
      { label: 'Membandingkan urutan', code: "const char SANDI[] = {'A', 'B', 'B', 'A'};\nchar masukan[4];\nint n = 0;\n\nbool cocok() {\n  for (int i = 0; i < 4; i++) {\n    if (masukan[i] != SANDI[i]) return false;\n  }\n  return true;\n}" },
    ],
    pitfalls: [
      'Lupa `break` di setiap `case`. Program "jatuh" ke case berikutnya dan menjalankan dua keadaan sekaligus.',
      'Lupa mengosongkan penghitung masukan (`n = 0`) setelah sandi diperiksa.',
    ],
    aliases: ['Urutan keadaan', 'Menyimpan urutan masukan', 'Membandingkan urutan masukan'],
  },
  {
    slug: 'define',
    title: '#define dan konstanta',
    category: 'Dasar program',
    minutes: 4,
    summary: 'Memberi nama pada angka tetap supaya kode mudah dibaca dan mudah diubah.',
    body: [
      '`#define MERAH PB0` adalah perintah preprosesor: sebelum kompilasi, setiap kata `MERAH` di kode diganti teks `PB0`. Tidak ada memori yang dipakai.',
      'Alternatifnya di C++ adalah `const int MERAH = 8;`, yang punya jenis data sehingga kompiler bisa memeriksa kesalahan.',
      'Dengan nama, mengganti pin cukup di satu tempat, dan kode `PORTB |= (1 << MERAH)` lebih jelas maksudnya daripada `PORTB |= 1`.',
    ],
    examples: [
      { label: 'C (AVR)', code: '#define MERAH  PB0\n#define KUNING PB1\n#define HIJAU  PB2\n\nDDRB |= (1 << MERAH) | (1 << KUNING) | (1 << HIJAU);' },
      { label: 'Arduino C++', code: 'const int LED = 13;\nconst unsigned long JEDA = 500;' },
    ],
    pitfalls: [
      'Memberi titik koma di akhir `#define`: `#define JEDA 500;` membuat `delay(JEDA)` menjadi `delay(500;)` dan gagal dikompilasi.',
    ],
    aliases: ['#define'],
  },
];
