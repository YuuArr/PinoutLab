// Dadu digital: seven segment katoda bersama dan tombol, register ATmega328P
#include <avr/io.h>
#include <util/delay.h>
#include <stdint.h>

// Segmen a..f di PC0..PC5 (pin 23-28), segmen g di PB1 (pin 15), tombol di PB2 (pin 16).
// Bit pola: 0 = a, 1 = b, ..., 6 = g.
static const uint8_t ANGKA[7] = {0x00, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D};

static void tampil(uint8_t pola) {
  PORTC = pola & 0x3F;
  if (pola & 0x40) PORTB |= _BV(PB1);
  else PORTB &= ~_BV(PB1);
}

static void tunda10(uint8_t n) {
  while (n--) _delay_ms(10);
}

static uint8_t ditekan(void) {
  return !(PINB & _BV(PB2));
}

int main(void) {
  DDRC = 0x3F;
  DDRB = _BV(PB1);
  PORTB = _BV(PB2);
  uint8_t acak = 1;
  tampil(ANGKA[1]);

  for (;;) {
    // Selama menunggu, angka terus berputar 1..6 sangat cepat: saat tombol ditekan, hasilnya acak.
    acak = acak % 6 + 1;
    if (!ditekan()) continue;

    for (uint8_t i = 0; i < 12; i++) {
      tampil(ANGKA[i % 6 + 1]);
      tunda10(4 + i);
    }
    tampil(ANGKA[acak]);

    while (ditekan()) _delay_ms(10);
    _delay_ms(30);
  }
}
