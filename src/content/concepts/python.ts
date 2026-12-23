import type { Concept } from './types';

export const PYTHON: Concept[] = [
  {
    slug: 'penomoran-bcm',
    title: 'Penomoran pin BCM dan fisik',
    category: 'Python di Raspberry Pi',
    minutes: 5,
    summary: 'Dua cara menomori pin Raspberry Pi, dan cara agar tidak salah sambung.',
    body: [
      'Header 40 pin punya nomor fisik 1 sampai 40, dihitung zig-zag dari pin 3,3V di pojok. Pin ganjil di baris dekat tepi dalam papan, pin genap di baris luar.',
      'Nomor BCM (atau GPIO) adalah nomor di dalam chip Broadcom. Contohnya GPIO17 berada di pin fisik 11, dan GPIO18 di pin fisik 12.',
      'gpiozero memakai nomor BCM secara bawaan: `LED(17)` berarti GPIO17. Nomor fisik bisa ditulis sebagai teks `LED("BOARD11")`.',
      'RPi.GPIO mewajibkan memilih salah satu dengan `GPIO.setmode(GPIO.BCM)` atau `GPIO.setmode(GPIO.BOARD)` sebelum memakai pin.',
    ],
    examples: [
      { label: 'Python', code: 'from gpiozero import LED\n\nled1 = LED(17)          # GPIO17 = pin fisik 11\nled2 = LED("BOARD11")   # pin yang sama\n\nimport RPi.GPIO as GPIO\nGPIO.setmode(GPIO.BCM)\nGPIO.setup(17, GPIO.OUT)' },
    ],
    pitfalls: [
      'Menyambung kabel ke pin fisik 17 untuk kode `LED(17)`. Pin fisik 17 adalah 3,3V, bukan GPIO17.',
      'Memberi 5V ke pin GPIO. Semua GPIO Raspberry Pi bekerja pada 3,3V dan tidak tahan 5V.',
    ],
    aliases: ['Penomoran BCM vs fisik'],
  },
  {
    slug: 'python-while-true',
    title: 'Program Python yang berjalan terus',
    category: 'Python di Raspberry Pi',
    minutes: 3,
    summary: 'Padanan loop() Arduino di Python: while True dengan sleep().',
    body: [
      'Program Python biasanya berjalan dari atas ke bawah lalu selesai. Untuk alat yang terus bekerja, taruh pekerjaan berulang di dalam `while True:`.',
      '`sleep(detik)` dari modul `time` menunggu dalam satuan detik, bukan milidetik. `sleep(0.5)` sama dengan `delay(500)` di Arduino.',
      'Program dihentikan dengan Ctrl+C, yang memunculkan `KeyboardInterrupt`.',
    ],
    examples: [
      { label: 'Python', code: 'from gpiozero import LED\nfrom time import sleep\n\nled = LED(17)\n\nwhile True:\n    led.on()\n    sleep(1)\n    led.off()\n    sleep(1)' },
    ],
    pitfalls: [
      'Menulis `sleep(1000)` dengan maksud satu detik. Program akan menunggu 1000 detik.',
      'Lupa indentasi di dalam `while True`. Baris yang tidak menjorok tidak ikut diulang.',
    ],
    aliases: ['Python: while True'],
  },
  {
    slug: 'objek-dan-method',
    title: 'Objek dan method di gpiozero',
    category: 'Python di Raspberry Pi',
    minutes: 5,
    summary: 'Membuat objek untuk setiap komponen dan mengendalikannya lewat method.',
    body: [
      'gpiozero mewakili setiap komponen dengan objek. `led = LED(17)` membuat objek LED yang terhubung ke GPIO17.',
      'Method adalah fungsi milik objek, dipanggil dengan titik: `led.on()`, `led.off()`, `led.toggle()`, `led.blink()`.',
      'Objek juga punya atribut, yaitu nilai yang bisa dibaca atau diubah: `led.is_lit`, `tombol.is_pressed`, atau `pwmled.value = 0.5`.',
    ],
    examples: [
      { label: 'Python', code: 'from gpiozero import LED, Buzzer\n\nmerah = LED(17)\nbel = Buzzer(27)\n\nmerah.blink(on_time=0.2, off_time=0.8)\nbel.beep(0.1, 0.1, n=3)\nprint(merah.is_lit)' },
    ],
    pitfalls: [
      'Lupa tanda kurung: `led.on` hanya menyebut method tanpa menjalankannya, LED tidak menyala.',
      'Membuat dua objek untuk pin yang sama. gpiozero menolak dengan pesan pin sudah dipakai.',
    ],
    aliases: ['Objek dan method'],
  },
  {
    slug: 'callback',
    title: 'Callback: fungsi yang dipanggil saat kejadian',
    category: 'Python di Raspberry Pi',
    minutes: 5,
    summary: 'Menyerahkan fungsi ke gpiozero supaya dijalankan otomatis saat tombol ditekan.',
    body: [
      'Daripada memeriksa tombol terus-menerus, kamu bisa memberi tahu gpiozero: "kalau tombol ditekan, jalankan fungsi ini". Fungsi yang diserahkan seperti itu disebut callback.',
      'Tulis nama fungsi tanpa tanda kurung: `tombol.when_pressed = bunyikan_bel`. Dengan kurung, fungsi justru dijalankan sekali saat itu juga.',
      'Setelah callback dipasang, program utama harus tetap hidup. `pause()` dari modul `signal` membuat program menunggu kejadian tanpa memakan prosesor.',
    ],
    examples: [
      { label: 'Python', code: 'from gpiozero import Button, Buzzer\nfrom signal import pause\n\ntombol = Button(17)\nbel = Buzzer(27)\n\ndef bunyikan_bel():\n    bel.beep(0.2, 0.2, n=2)\n\ntombol.when_pressed = bunyikan_bel\npause()' },
    ],
    pitfalls: [
      'Menulis `tombol.when_pressed = bunyikan_bel()`. Fungsi langsung jalan sekali dan callback-nya menjadi `None`.',
      'Lupa `pause()`. Program selesai seketika dan tombol tidak pernah dibaca.',
    ],
    aliases: ['Callback (fungsi panggilan balik)'],
  },
  {
    slug: 'try-finally',
    title: 'try / finally dan GPIO.cleanup()',
    category: 'Python di Raspberry Pi',
    minutes: 4,
    summary: 'Memastikan pin dikembalikan ke keadaan aman ketika program dihentikan dengan Ctrl+C.',
    body: [
      'Saat program RPi.GPIO dihentikan, pin keluaran tetap dalam keadaan terakhirnya. LED bisa tetap menyala dan pin tetap terkunci untuk program berikutnya.',
      'Blok `finally` selalu dijalankan, entah program selesai normal, error, atau dihentikan dengan Ctrl+C. Tempat yang tepat untuk `GPIO.cleanup()`.',
      'gpiozero merapikan pin secara otomatis saat program keluar, jadi pola ini terutama diperlukan untuk RPi.GPIO.',
    ],
    examples: [
      { label: 'Python', code: 'import RPi.GPIO as GPIO\nfrom time import sleep\n\nGPIO.setmode(GPIO.BCM)\nGPIO.setup(17, GPIO.OUT)\n\ntry:\n    while True:\n        GPIO.output(17, GPIO.HIGH)\n        sleep(0.5)\n        GPIO.output(17, GPIO.LOW)\n        sleep(0.5)\nfinally:\n    GPIO.cleanup()' },
    ],
    pitfalls: [
      'Menaruh `GPIO.cleanup()` setelah `while True` tanpa `try`. Baris itu tidak pernah tercapai.',
    ],
    aliases: ['try / finally'],
  },
];
