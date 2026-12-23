import type { Concept } from './types';

export const SINYAL: Concept[] = [
  {
    slug: 'pwm',
    title: 'PWM dan duty cycle',
    category: 'Sinyal, sensor & aktuator',
    minutes: 8,
    summary: 'Meredupkan LED dan mengatur kecepatan motor dengan menyalakan-mematikan pin sangat cepat.',
    body: [
      'Pin digital hanya bisa HIGH atau LOW. PWM (pulse width modulation) menyalakan dan mematikan pin ratusan sampai ribuan kali per detik. Mata dan motor merasakan rata-ratanya.',
      'Duty cycle adalah persentase waktu pin menyala dalam satu periode. Duty 25% pada 5V terasa seperti sekitar 1,25V: LED redup, motor pelan.',
      'Resolusi menentukan jumlah langkah. Resolusi 8-bit berarti 256 langkah (0 sampai 255): 0 mati, 255 menyala penuh, 128 sekitar 50%.',
      'Uno: `analogWrite(pin, 0..255)` hanya di pin bertanda ~ (3, 5, 6, 9, 10, 11), frekuensi sekitar 490 Hz (980 Hz di pin 5 dan 6).',
      'ESP32 (core Arduino 3.x): `ledcAttach(pin, frekuensi, resolusi)` sekali di `setup()`, lalu `ledcWrite(pin, duty)`. Hampir semua pin keluaran bisa dipakai.',
      'Raspberry Pi: `PWMLED(17)` dari gpiozero dengan nilai 0.0 sampai 1.0, atau `GPIO.PWM(pin, frekuensi)` dari RPi.GPIO dengan `ChangeDutyCycle(0..100)` dalam persen.',
      'Tanpa perangkat PWM, ATmega328P bisa membuat PWM sendiri: nyalakan pin selama N langkah dari 100, matikan selama sisanya, ulangi cepat.',
    ],
    examples: [
      { label: 'Arduino Uno', code: 'analogWrite(9, 64);    // sekitar 25%' },
      { label: 'ESP32', code: 'const int LED = 2;\n\nvoid setup() {\n  ledcAttach(LED, 5000, 8);   // 5 kHz, 8-bit\n}\n\nvoid loop() {\n  for (int d = 0; d <= 255; d++) {\n    ledcWrite(LED, d);\n    delay(5);\n  }\n}' },
      { label: 'Python', code: 'from gpiozero import PWMLED\n\nled = PWMLED(18)\nled.value = 0.25       # 25%' },
      { label: 'C (AVR) — PWM buatan sendiri', code: 'for (uint8_t i = 0; i < 100; i++) {\n    if (i < terang) PORTB |= (1 << PB1);\n    else            PORTB &= ~(1 << PB1);\n    _delay_us(100);\n}' },
    ],
    pitfalls: [
      'Memakai `analogWrite` di pin Uno tanpa tanda ~. Hasilnya hanya mati atau menyala penuh.',
      'Memakai `ledcSetup` dan `ledcAttachPin` dari contoh lama. Keduanya sudah dihapus di core ESP32 versi 3.x; pakai `ledcAttach`.',
      'Mengira PWM menurunkan tegangan sebenarnya. Pin tetap memberi 5V atau 3,3V penuh saat menyala; hanya rata-ratanya yang turun.',
    ],
    aliases: ['PWM', 'PWM (modulasi lebar pulsa)', 'PWM dan duty cycle', 'PWM: meredupkan LED', 'Duty cycle', 'Resolusi 8-bit', 'PWM dengan ledc'],
  },
  {
    slug: 'servo',
    title: 'Servo dan sinyal 50 Hz',
    category: 'Sinyal, sensor & aktuator',
    minutes: 6,
    summary: 'Mengatur sudut servo SG90 dengan lebar pulsa setiap 20 milidetik.',
    body: [
      'Servo menerima satu pulsa setiap 20 ms (50 Hz). Lebar pulsa menentukan sudut: sekitar 0,5 ms untuk 0°, 1,5 ms untuk 90°, dan sekitar 2,4 ms untuk 180° pada SG90. Angka pastinya sedikit berbeda antar merek.',
      'Library `Servo` di Arduino mengurus pulsanya: cukup `servo.write(sudut)`. Di ESP32 pakai library `ESP32Servo` dengan cara yang sama.',
      'Di Raspberry Pi dengan RPi.GPIO, pulsa dibuat dari PWM 50 Hz. Duty cycle 2,5% sama dengan 0,5 ms dan 12% sama dengan 2,4 ms, sehingga `duty = 2.5 + sudut * 9.5 / 180`.',
      'Pada ATmega328P tanpa library, pulsa dibuat manual: pin HIGH selama lebar pulsa, lalu LOW sampai genap 20 ms, diulang terus.',
      'Kabel servo SG90: cokelat = GND, merah = +5V, oranye = sinyal.',
    ],
    examples: [
      { label: 'Arduino C++', code: '#include <Servo.h>\n\nServo palang;\n\nvoid setup() {\n  palang.attach(9);\n}\n\nvoid loop() {\n  palang.write(0);\n  delay(1000);\n  palang.write(90);\n  delay(1000);\n}' },
      { label: 'Python (RPi.GPIO)', code: 'pwm = GPIO.PWM(18, 50)       # 50 Hz\npwm.start(0)\nduty = 2.5 + sudut * 9.5 / 180\npwm.ChangeDutyCycle(duty)' },
    ],
    pitfalls: [
      'Memberi daya servo dari pin 3,3V Raspberry Pi atau ESP32. Servo butuh 5V dan arus lonjakan beberapa ratus mA; ambil dari 5V dan sambungkan GND bersama.',
      'Memaksa servo ke sudut di luar jangkauan mekaniknya. Servo berdengung, panas, dan roda giginya bisa rusak.',
    ],
    aliases: ['Servo dan PWM', 'Servo dan sinyal PWM', 'Sinyal servo (PWM 50 Hz)'],
  },
  {
    slug: 'h-bridge',
    title: 'Driver motor H-bridge (L298N)',
    category: 'Sinyal, sensor & aktuator',
    minutes: 10,
    summary: 'Menggerakkan motor DC maju, mundur, dan dengan kecepatan berbeda tanpa merusak mikrokontroler.',
    body: [
      'Motor DC butuh arus ratusan mA sampai beberapa ampere, jauh di atas kemampuan pin mikrokontroler. Driver seperti L298N menerima sinyal kecil dari pin dan meneruskan arus besar dari baterai ke motor.',
      'H-bridge adalah empat saklar yang tersusun seperti huruf H. Dengan menutup pasangan saklar yang berbeda, arah arus ke motor dibalik sehingga motor berputar mundur.',
      'Pada L298N, IN1 dan IN2 menentukan arah: IN1 HIGH dan IN2 LOW untuk maju, sebaliknya untuk mundur, keduanya sama untuk berhenti. Pin ENA menerima PWM untuk kecepatan.',
      'L298N memakai transistor lama yang membuang sekitar 2V. Baterai 7,4V hanya memberi sekitar 5,4V ke motor.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'const int ENA = 9, IN1 = 8, IN2 = 7;\n\nvoid maju(int kecepatan) {     // 0..255\n  digitalWrite(IN1, HIGH);\n  digitalWrite(IN2, LOW);\n  analogWrite(ENA, kecepatan);\n}\n\nvoid berhenti() {\n  digitalWrite(IN1, LOW);\n  digitalWrite(IN2, LOW);\n}' },
    ],
    pitfalls: [
      'Lupa menyambung GND baterai motor dengan GND board. Sinyal IN dan ENA tidak punya acuan dan motor bertingkah aneh.',
      'Membiarkan jumper ENA terpasang saat ingin mengatur kecepatan. Jumper itu membuat ENA selalu HIGH; lepas dulu lalu sambungkan ke pin PWM.',
      'Menyambung motor langsung ke pin mikrokontroler. Pin bisa langsung rusak.',
    ],
    aliases: ['Driver H-bridge', 'H-bridge: membalik arah motor', 'PWM untuk motor'],
  },
  {
    slug: 'ultrasonik',
    title: 'Sensor ultrasonik HC-SR04',
    category: 'Sinyal, sensor & aktuator',
    minutes: 6,
    summary: 'Mengukur jarak dengan gelombang suara dan lebar pulsa di pin ECHO.',
    body: [
      'HC-SR04 mengirim bunyi 40 kHz yang tidak terdengar manusia, lalu menunggu pantulannya. Jarak dihitung dari lamanya bunyi pulang-pergi.',
      'Langkahnya: beri pulsa HIGH 10 mikrodetik ke TRIG. Sensor lalu membuat ECHO HIGH selama bunyi di perjalanan. Ukur lebar pulsa ECHO itu.',
      'Kecepatan suara sekitar 343 m/s atau 0,0343 cm per mikrodetik. Karena bunyi menempuh jarak dua kali, jarak (cm) = durasi (µs) × 0,0343 / 2, kira-kira durasi / 58.',
      'Di Arduino lebar pulsa diukur dengan `pulseIn(ECHO, HIGH, batas)`. Batas waktu (timeout) penting: bila tidak ada pantulan, `pulseIn` mengembalikan 0 alih-alih menunggu lama. 30000 µs cukup untuk sekitar 5 meter.',
      'Jangkauan yang andal sekitar 2 sampai 400 cm. Benda lunak seperti kain menyerap bunyi dan sulit terdeteksi.',
    ],
    examples: [
      { label: 'Arduino C++', code: 'long ukurJarak() {\n  digitalWrite(TRIG, LOW);\n  delayMicroseconds(2);\n  digitalWrite(TRIG, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG, LOW);\n  long durasi = pulseIn(ECHO, HIGH, 30000);\n  return durasi / 58;          // 0 berarti tidak ada pantulan\n}' },
      { label: 'Python', code: 'from gpiozero import DistanceSensor\n\nsensor = DistanceSensor(echo=24, trigger=23)\nprint("%.1f cm" % (sensor.distance * 100))' },
    ],
    pitfalls: [
      'Menyambung ECHO (5V) langsung ke ESP32 atau Raspberry Pi. Pin 3,3V bisa rusak; pakai pembagi tegangan.',
      'Menganggap hasil 0 cm berarti benda menempel. Biasanya itu tanda timeout: tidak ada pantulan sama sekali.',
    ],
    aliases: ['Cara kerja sensor ultrasonik', 'Cara kerja ultrasonik', 'Mengukur lebar pulsa', 'Timeout'],
  },
  {
    slug: 'pembagi-tegangan',
    title: 'Pembagi tegangan',
    category: 'Sinyal, sensor & aktuator',
    minutes: 6,
    summary: 'Dua resistor yang menurunkan sinyal 5V menjadi sekitar 3,3V supaya aman untuk ESP32 dan Raspberry Pi.',
    body: [
      'Dua resistor disusun seri dari sinyal ke GND. Tegangan di titik tengahnya adalah Vout = Vin × R2 / (R1 + R2), dengan R2 adalah resistor yang menuju GND.',
      'Dengan R1 = 1 kΩ dan R2 = 2 kΩ, sinyal 5V menjadi 5 × 2 / 3 = 3,33V. Pas untuk pin 3,3V.',
      'Pembagi tegangan hanya cocok untuk sinyal, bukan untuk memberi daya. Begitu beban menarik arus, tegangannya turun.',
    ],
    examples: [
      { label: 'Rangkaian', code: 'ECHO (5V) ──[ R1 1 kΩ ]──┬── ke GPIO (3,33V)\n                         │\n                    [ R2 2 kΩ ]\n                         │\n                        GND' },
    ],
    pitfalls: [
      'Menukar R1 dan R2. Hasilnya 1,67V, terlalu rendah untuk dibaca HIGH dengan andal.',
      'Memakai pembagi tegangan untuk menyalakan modul 3,3V dari 5V. Pakai regulator, bukan resistor.',
    ],
    aliases: ['Pembagi tegangan'],
  },
];
