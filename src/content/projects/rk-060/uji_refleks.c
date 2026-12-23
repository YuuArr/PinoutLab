#include <avr/io.h>
#include <util/delay.h>

#define HIJAU    PB1
#define MERAH    PB2
#define KUNING   PB3
#define BUZZER   PB4
#define TOMBOL   PB5
#define KELUARAN ((1 << HIJAU) | (1 << MERAH) | (1 << KUNING) | (1 << BUZZER))
#define BATAS_MS 300

static uint16_t acak = 12345;

/* Pembangkit angka acak sederhana (LFSR 16 bit). */
static uint16_t angka_acak(void) {
  uint16_t bit = ((acak >> 0) ^ (acak >> 2) ^ (acak >> 3) ^ (acak >> 5)) & 1;
  acak = (acak >> 1) | (bit << 15);
  return acak;
}

static uint8_t ditekan(void) {
  return !(PINB & (1 << TOMBOL));
}

/* Menyalakan lampu tertentu selama n × 10 ms, lalu memadamkan semuanya. */
static void tampilkan(uint8_t lampu, uint8_t n) {
  uint8_t i;
  PORTB = (PORTB & ~KELUARAN) | lampu;
  for (i = 0; i < n; i++) {
    _delay_ms(10);
  }
  PORTB &= ~KELUARAN;
}

int main(void) {
  DDRB |= KELUARAN;
  PORTB |= (1 << TOMBOL);

  while (1) {
    while (ditekan()) {
      angka_acak();
      _delay_ms(10);
    }

    uint16_t tunggu = 100 + angka_acak() % 200;
    uint16_t i;
    uint8_t curang = 0;
    for (i = 0; i < tunggu; i++) {
      if (ditekan()) {
        curang = 1;
        break;
      }
      _delay_ms(10);
    }
    if (curang) {
      tampilkan((1 << MERAH) | (1 << BUZZER), 100);
      continue;
    }

    PORTB |= (1 << KUNING);
    uint16_t ms = 0;
    while (!ditekan() && ms < 2000) {
      _delay_ms(1);
      ms++;
    }
    PORTB &= ~(1 << KUNING);

    if (ms < BATAS_MS) {
      tampilkan(1 << HIJAU, 150);
    } else {
      tampilkan(1 << MERAH, 150);
    }
  }
}
