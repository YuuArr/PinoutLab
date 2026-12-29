import type { Concept } from './types';

export const REGISTER: Concept[] = [
  {
    slug: 'biner-dan-heksadesimal',
    title: 'Bilangan biner dan heksadesimal',
    category: 'Register & bit',
    minutes: 5,
    summary: 'Cara mikrokontroler menyimpan angka sebagai deretan 0 dan 1, dan cara menuliskannya dengan ringkas.',
    body: [
      'Biner hanya memakai angka 0 dan 1. Setiap posisi bernilai dua kali posisi di kanannya: 1, 2, 4, 8, 16, dan seterusnya. Biner `101` = 4 + 0 + 1 = 5.',
      'Satu digit biner disebut bit. Delapan bit adalah satu byte, yang bisa menyimpan 0 sampai 255. Setiap register ATmega328P berukuran satu byte, dan setiap bitnya mengatur satu pin.',
      'Heksadesimal (basis 16) memakai 0 sampai 9 lalu A sampai F. Satu digit heksa mewakili tepat empat bit, jadi satu byte cukup ditulis dua digit: `0xFF` = `0b11111111` = 255.',
      'Tiga LED dapat menampilkan angka 0 sampai 7 dalam biner: setiap LED adalah satu bit.',
    ],
    examples: [
      { label: 'C', code: 'uint8_t a = 0b00000101;   // 5\nuint8_t b = 0x2A;         // 42 = 0b00101010\nuint8_t c = 0xFF;         // 255' },
      { label: 'Python', code: 'print(bin(5))      # 0b101\nprint(hex(42))     # 0x2a\nprint(0b101 + 1)   # 6' },
    ],
    pitfalls: [
      'Menulis `0101` dengan maksud biner. Di C, angka yang diawali 0 dibaca sebagai oktal (basis 8), jadi `0101` bernilai 65.',
    ],
    aliases: ['Bilangan biner', 'Bilangan heksadesimal'],
  },
  {
    slug: 'operator-bit',
    title: 'Operator bit dan masker',
    category: 'Register & bit',
    minutes: 6,
    summary: 'Menyalakan, mematikan, membalik, dan membaca satu bit tanpa mengganggu bit lain.',
    body: [
      '`1 << n` menggeser angka 1 ke posisi bit ke-n. `1 << 3` = `0b00001000`. Hasil seperti ini disebut masker: pola yang menandai bit mana yang ingin diubah.',
      '`|=` (OR) menyalakan bit: `PORTB |= (1 << PB0);`. `&= ~` (AND dengan kebalikan) mematikan bit: `PORTB &= ~(1 << PB0);`. `^=` (XOR) membalik bit: `PORTB ^= (1 << PB0);`.',
      'Untuk membaca satu bit, geser ke kanan lalu ambil bit terendah: `(nilai >> n) & 1` menghasilkan 0 atau 1. Cara lain: `nilai & (1 << n)` bernilai bukan nol bila bit itu menyala.',
      'Lampu berjalan bisa dibuat dengan menggeser satu bit menyala ke kiri setiap langkah: `pola <<= 1`.',
    ],
    examples: [
      { label: 'C (AVR)', code: 'PORTB |=  (1 << PB0);   // nyalakan bit 0\nPORTB &= ~(1 << PB1);   // matikan bit 1\nPORTB ^=  (1 << PB2);   // balik bit 2\n\nuint8_t angka = 5;      // 0b101\nfor (uint8_t i = 0; i < 3; i++) {\n    uint8_t bit = (angka >> i) & 1;\n}' },
      { label: 'Python', code: 'angka = 5\nfor i, led in enumerate(leds):\n    led.value = (angka >> i) & 1' },
    ],
    pitfalls: [
      'Menulis `PORTB = (1 << PB0);` alih-alih `|=`. Semua bit lain di port ikut menjadi 0 dan LED lain padam.',
      'Tertukar antara `&` (bit) dan `&&` (logika), atau `~` dan `!`. `~0x01` adalah `0xFE`, sedangkan `!0x01` adalah 0.',
    ],
    aliases: ['Operator bit >> dan &', 'Operator bit: |=, ^=, <<', 'Operator bit: |=, &=, <<', 'Operator geser <<', 'Geser dan masker bit', 'Masker bit'],
  },
  {
    slug: 'register-ddr-port-pin',
    title: 'Register DDR, PORT, dan PIN',
    category: 'Register & bit',
    minutes: 8,
    summary: 'Tiga register yang mengatur setiap pin ATmega328P, dan yang sebenarnya dikerjakan pinMode, digitalWrite, dan digitalRead.',
    body: [
      'Pin ATmega328P dikelompokkan dalam port: Port B (PB0 sampai PB5 = pin Arduino D8 sampai D13), Port C (PC0 sampai PC5 = A0 sampai A5), dan Port D (PD0 sampai PD7 = D0 sampai D7). Setiap port punya tiga register 8-bit.',
      '`DDRx` (data direction): bit 1 berarti pin keluaran, bit 0 berarti masukan. Inilah yang dilakukan `pinMode`.',
      '`PORTx`: untuk pin keluaran, bit 1 membuat pin HIGH dan 0 membuat LOW. Untuk pin masukan, bit 1 menyalakan pull-up internal.',
      '`PINx`: dibaca untuk mengetahui keadaan pin sekarang. Menulis 1 ke bit PINx membalik keadaan pin keluaran, fitur khusus ATmega328P.',
      'Menulis register langsung jauh lebih cepat daripada `digitalWrite` dan bisa mengubah beberapa pin sekaligus dalam satu perintah.',
    ],
    examples: [
      { label: 'C (AVR)', code: '#include <avr/io.h>\n\nint main(void) {\n    DDRB  |= (1 << PB0);    // PB0 keluaran (LED)\n    DDRB  &= ~(1 << PB1);   // PB1 masukan (tombol)\n    PORTB |= (1 << PB1);    // pull-up untuk PB1\n\n    for (;;) {\n        if (PINB & (1 << PB1)) PORTB &= ~(1 << PB0);  // dilepas\n        else                   PORTB |=  (1 << PB0);  // ditekan\n    }\n}' },
    ],
    pitfalls: [
      'Membaca `PORTB` untuk mengetahui keadaan tombol. `PORTB` hanya berisi apa yang kamu tulis; keadaan pin dibaca dari `PINB`.',
      'Mengubah PD0 dan PD1 di Arduino Uno. Keduanya dipakai jalur USB serial untuk unggah program.',
    ],
    aliases: ['Register DDR, PORT, PIN', 'Register PINx'],
  },
  {
    slug: 'fuse-dan-clock',
    title: 'Fuse dan sumber clock',
    category: 'Register & bit',
    minutes: 5,
    summary: 'Pengaturan permanen di dalam ATmega328P yang menentukan kecepatan detak chip, dan kenapa F_CPU harus sesuai.',
    body: [
      'Clock adalah detak yang menggerakkan setiap instruksi. ATmega328P bisa memakai osilator internal 8 MHz, atau kristal luar seperti 16 MHz di Arduino Uno.',
      'Fuse adalah bit pengaturan yang tersimpan di chip dan tidak berubah saat program diganti. Fuse dibaca dan ditulis dengan programmer (misalnya USBasp) memakai avrdude.',
      'Chip baru dari pabrik memakai osilator internal 8 MHz dengan fuse CKDIV8 aktif, sehingga berjalan 1 MHz. Mengubah lfuse ke `0xE2` mematikan pembagi 8 sehingga chip berjalan 8 MHz.',
      '`F_CPU` memberi tahu library seperti `_delay_ms` berapa kecepatan chip. Nilainya harus sama dengan kecepatan sebenarnya; bila tidak, semua jeda ikut salah.',
    ],
    examples: [
      { label: 'C (AVR)', code: '#define F_CPU 8000000UL   // harus sebelum include util/delay.h\n#include <util/delay.h>\n\n_delay_ms(500);           // benar-benar 0,5 detik bila chip 8 MHz' },
      { label: 'avrdude', code: 'avrdude -c usbasp -p m328p -U lfuse:w:0xE2:m' },
    ],
    pitfalls: [
      'F_CPU 8 MHz padahal chip masih 1 MHz. LED yang seharusnya berkedip tiap 0,5 detik malah tiap 4 detik.',
      'Menulis fuse sembarangan. Memilih sumber clock luar padahal tidak ada kristal membuat chip tidak bisa diprogram lagi tanpa alat khusus.',
    ],
    aliases: ['Fuse dan sumber clock'],
  },
  {
    slug: 'register-spi',
    title: 'Register SPI: SPCR, SPSR, SPDR',
    category: 'Register & bit',
    minutes: 10,
    summary: 'SPI perangkat keras ATmega328P diatur lewat tiga register: kendali, status, dan data.',
    body: [
      '`SPCR` (kendali): bit `SPE` menyalakan SPI, `MSTR` menjadikan chip master, `SPR1:SPR0` memilih pembagi clock. Mode 0 berarti `CPOL` dan `CPHA` nol.',
      'Pin MOSI (PB3), SCK (PB5), dan SS (PB2) harus dijadikan keluaran lewat `DDRB` sebelum SPI dipakai. MISO (PB4) otomatis menjadi masukan.',
      'Menulis ke `SPDR` langsung memulai pengiriman 8 bit. Setelah bit `SPIF` di `SPSR` menyala, byte balasan dari modul bisa dibaca dari `SPDR`.',
      'Pilih chip dilakukan sendiri: tarik SS LOW sebelum transaksi dan kembalikan HIGH sesudahnya.',
    ],
    examples: [
      { label: 'C (avr-gcc)', code: 'DDRB |= (1 << PB2) | (1 << PB3) | (1 << PB5);\nSPCR = (1 << SPE) | (1 << MSTR) | (1 << SPR0);\n\nuint8_t kirim(uint8_t b) {\n  SPDR = b;\n  while (!(SPSR & (1 << SPIF))) {}\n  return SPDR;\n}' },
    ],
    pitfalls: [
      'Membiarkan PB2 (SS) sebagai masukan. Kalau pin itu tertarik LOW, ATmega keluar dari mode master tanpa peringatan.',
      'Membaca `SPDR` sebelum `SPIF` menyala. Byte yang terbaca masih byte lama.',
    ],
    aliases: ['Register SPI: SPCR, SPSR, SPDR'],
  },
];
