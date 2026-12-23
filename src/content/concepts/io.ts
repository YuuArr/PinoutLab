import type { Concept } from './types';

export const IO: Concept[] = [
  {
    slug: 'resistor-led',
    title: 'Kenapa LED butuh resistor',
    category: 'Masukan & keluaran',
    minutes: 4,
    summary: 'Resistor membatasi arus supaya LED dan pin mikrokontroler tidak rusak.',
    body: [
      'LED tidak membatasi arusnya sendiri. Begitu tegangan melewati tegangan majunya (sekitar 2V untuk LED merah, sekitar 3V untuk biru dan putih), arus naik sangat cepat sampai LED atau pin rusak.',
      'Resistor seri menahan arus. Rumusnya hukum Ohm: R = (Vsumber − Vled) / I. Untuk Uno 5V, LED merah 2V, dan arus 15 mA: (5 − 2) / 0,015 = 200 Ω, sehingga dipakai nilai standar terdekat di atasnya, 220 Ω.',
      'Di ESP32 dan Raspberry Pi (3,3V), resistor 220 Ω memberi sekitar 6 mA pada LED merah. Masih cukup terang dan aman untuk pin.',
      'Batas arus satu pin Uno yang dianjurkan sekitar 20 mA (40 mA adalah batas mutlak yang merusak). Pin ESP32 dan Raspberry Pi lebih lemah, jadi jangan pernah menyambung LED tanpa resistor.',
    ],
    examples: [
      { label: 'Hitung', code: 'R = (Vsumber - Vled) / I\n  = (5 V - 2 V) / 0,015 A\n  = 200 Ω  -> pakai 220 Ω\n\nArus sebenarnya = (5 - 2) / 220 = 13,6 mA' },
    ],
    pitfalls: [
      'Memasang LED terbalik. Kaki panjang (anoda, +) ke arah pin, kaki pendek (katoda, −) ke GND.',
      'Memakai satu resistor untuk beberapa LED paralel. Arus terbagi tidak rata; beri setiap LED resistornya sendiri.',
    ],
    aliases: ['Kenapa LED butuh resistor'],
  },
  {
    slug: 'pull-up',
    title: 'Tombol dan resistor pull-up',
    category: 'Masukan & keluaran',
    minutes: 5,
    summary: 'Membaca tombol dengan benar memakai resistor pull-up internal, sehingga tombol cukup disambung ke GND.',
    body: [
      'Pin masukan yang tidak tersambung ke mana pun disebut "mengambang": nilainya berganti-ganti HIGH dan LOW karena derau. Karena itu pin perlu ditarik ke satu tegangan tetap.',
      'Resistor pull-up menarik pin ke tegangan kerja (HIGH). Tombol disambung antara pin dan GND, jadi saat ditekan pin menjadi LOW. Logikanya terbalik: ditekan = LOW.',
      'Hampir semua mikrokontroler punya pull-up di dalam chip. Di Arduino aktifkan dengan `pinMode(pin, INPUT_PULLUP)`; di ATmega328P tulis 1 ke bit PORTx saat pin berupa masukan; di Raspberry Pi pakai `pull_up_down=GPIO.PUD_UP` atau `Button()` dari gpiozero yang sudah memakai pull-up secara bawaan.',
      'Dengan gpiozero, `tombol.is_pressed` sudah membalik logika untukmu, jadi bernilai `True` saat tombol ditekan.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'const int TOMBOL = 2;\n\nvoid setup() {\n  pinMode(TOMBOL, INPUT_PULLUP);\n}\n\nvoid loop() {\n  if (digitalRead(TOMBOL) == LOW) {\n    // ditekan\n  }\n}' },
      { label: 'Python (gpiozero)', code: 'from gpiozero import Button\n\ntombol = Button(17)        # pull-up aktif bawaan\nif tombol.is_pressed:\n    print("ditekan")' },
      { label: 'C (AVR)', code: 'DDRB  &= ~(1 << PB1);   // PB1 masukan\nPORTB |=  (1 << PB1);   // pull-up internal aktif\n\nif (!(PINB & (1 << PB1))) {\n    // ditekan (LOW)\n}' },
    ],
    pitfalls: [
      'Memakai `INPUT` biasa tanpa resistor luar. Tombol seperti ditekan sendiri secara acak.',
      'Di ESP32, GPIO34 sampai GPIO39 hanya masukan dan tidak punya pull-up internal. Untuk tombol pilih pin lain atau pasang resistor 10 kΩ sendiri.',
    ],
    aliases: ['INPUT_PULLUP', 'Digital input dan pull-up', 'Tombol dengan pull-up', 'Pull-up internal', 'gpiozero Button'],
  },
  {
    slug: 'deteksi-tepi',
    title: 'Deteksi tepi dan mode on/off',
    category: 'Masukan & keluaran',
    minutes: 5,
    summary: 'Bereaksi hanya pada saat tombol baru ditekan, bukan selama tombol ditahan.',
    body: [
      '`loop()` berputar ribuan kali per detik. Bila kamu menyalakan-mematikan LED setiap kali tombol terbaca LOW, LED akan berkedip liar selama tombol ditahan.',
      'Solusinya membandingkan keadaan sekarang dengan keadaan pada putaran sebelumnya. Perubahan dari HIGH ke LOW disebut tepi turun (falling edge) dan hanya terjadi sekali per tekanan.',
      'Dengan tepi ini kamu bisa membuat mode on/off (toggle): setiap tekanan membalik variabel `menyala = !menyala`.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'int sebelumnya = HIGH;\nbool menyala = false;\n\nvoid loop() {\n  int sekarang = digitalRead(TOMBOL);\n  if (sebelumnya == HIGH && sekarang == LOW) {  // tepi turun\n    menyala = !menyala;\n    digitalWrite(LED, menyala);\n  }\n  sebelumnya = sekarang;\n}' },
      { label: 'C (AVR)', code: 'uint8_t lama = 1;\n\nfor (;;) {\n    uint8_t baru = (PINB >> PB1) & 1;\n    if (lama && !baru) {        // tepi turun\n        PORTB ^= (1 << PB0);    // balik LED\n    }\n    lama = baru;\n}' },
    ],
    pitfalls: [
      'Lupa memperbarui `sebelumnya` di akhir loop. Tepi tidak pernah terdeteksi lagi.',
      'Tepi terdeteksi dua kali karena kontak tombol memantul. Tambahkan debounce.',
    ],
    aliases: ['Deteksi tepi (edge)', 'Deteksi tepi tombol', 'Mode on/off (toggle)'],
  },
  {
    slug: 'debounce',
    title: 'Debounce tombol',
    category: 'Masukan & keluaran',
    minutes: 5,
    summary: 'Mengabaikan getaran kontak logam tombol agar satu tekanan terbaca satu kali.',
    body: [
      'Kontak di dalam tombol terbuat dari logam yang memantul beberapa kali saat ditekan. Selama sekitar 5 sampai 20 milidetik sinyalnya berganti HIGH-LOW-HIGH dengan cepat.',
      'Mikrokontroler cukup cepat untuk membaca setiap pantulan sebagai tekanan baru. Akibatnya stopwatch mulai lalu langsung berhenti, atau penghitung melompat dua angka.',
      'Cara termudah: setelah tepi terdeteksi, abaikan tombol selama sekitar 50 ms. Bisa dengan `delay(50)` singkat atau dengan mencatat `millis()` tekanan terakhir.',
      'Di gpiozero cukup tulis `Button(17, bounce_time=0.05)`.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'unsigned long terakhirTekan = 0;\n\nif (sebelumnya == HIGH && sekarang == LOW\n    && millis() - terakhirTekan > 50) {\n  terakhirTekan = millis();\n  // satu tekanan sah\n}' },
    ],
    pitfalls: [
      'Waktu debounce terlalu panjang (misalnya 500 ms). Tekanan cepat berikutnya terlewat.',
    ],
    aliases: ['Debounce tombol'],
  },
  {
    slug: 'adc',
    title: 'ADC: membaca tegangan analog',
    category: 'Masukan & keluaran',
    minutes: 5,
    summary: 'Mengubah tegangan dari potensiometer atau sensor menjadi angka dengan analogRead.',
    body: [
      'ADC (analog-to-digital converter) mengukur tegangan di pin dan mengubahnya menjadi angka bulat. Semakin banyak bit, semakin halus langkahnya.',
      'Arduino Uno memakai ADC 10-bit: 0V terbaca 0 dan 5V terbaca 1023. Satu langkah sekitar 4,9 mV. Pin analognya A0 sampai A5.',
      'ESP32 memakai ADC 12-bit: 0 sampai 4095 untuk rentang sekitar 0 sampai 3,3V. Hasilnya kurang lurus di dekat 0V dan 3,3V, jadi jangan berharap ketepatan tinggi di ujung rentang.',
      'Potensiometer adalah pembagi tegangan yang bisa diputar: kaki tengahnya memberi tegangan antara 0V dan tegangan kerja tergantung posisi putaran.',
    ],
    examples: [
      { label: 'Arduino Uno', code: 'int nilai = analogRead(A0);          // 0..1023\nfloat volt = nilai * 5.0 / 1023.0;' },
      { label: 'ESP32', code: 'int nilai = analogRead(34);          // 0..4095\nfloat volt = nilai * 3.3 / 4095.0;' },
    ],
    pitfalls: [
      'Raspberry Pi tidak punya ADC sama sekali. Untuk potensiometer perlu chip tambahan seperti MCP3008.',
      'Di ESP32, pin ADC2 (misalnya GPIO 0, 2, 4, 12 sampai 15, 25 sampai 27) tidak bisa dibaca saat Wi-Fi menyala. Pakai pin ADC1 (GPIO 32 sampai 39).',
      'Memberi tegangan di atas 3,3V ke pin ESP32 merusak pin.',
    ],
    aliases: ['ADC: membaca tegangan', 'ADC 12-bit ESP32'],
  },
  {
    slug: 'map',
    title: 'map(): mengubah rentang angka',
    category: 'Masukan & keluaran',
    minutes: 5,
    summary: 'Mengubah angka dari satu rentang ke rentang lain, misalnya 0..1023 menjadi sudut 0..180.',
    body: [
      '`map(nilai, dariMin, dariMax, keMin, keMax)` menghitung perbandingan lurus. Potensiometer di tengah (512) menjadi 90 derajat bila dipetakan ke 0..180.',
      'Rumusnya: `(nilai - dariMin) * (keMax - keMin) / (dariMax - dariMin) + keMin`. Arduino menghitungnya dengan bilangan bulat, sehingga pecahan dibuang.',
      '`map` tidak membatasi hasil. Bila nilai masukan di luar rentang, hasil juga keluar rentang; batasi dengan `constrain(hasil, min, max)`.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'int pot = analogRead(A0);            // 0..1023\nint sudut = map(pot, 0, 1023, 0, 180);\nint bpm = map(pot, 0, 1023, 40, 200);\nbpm = constrain(bpm, 40, 200);' },
      { label: 'Python', code: 'def petakan(x, a1, a2, b1, b2):\n    return (x - a1) * (b2 - b1) / (a2 - a1) + b1' },
    ],
    pitfalls: [
      'Mengira rentang tujuan harus naik. `map(x, 0, 1023, 180, 0)` sah dan membalik arah putaran.',
      'Memetakan ke rentang kecil dengan bilangan bulat membuat banyak nilai masukan menghasilkan angka yang sama. Itu wajar.',
    ],
    aliases: ['Fungsi map', 'map(): mengubah rentang angka'],
  },
];
