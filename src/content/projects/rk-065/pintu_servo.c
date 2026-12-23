#include <avr/io.h>
#include <util/delay.h>

#define TOMBOL PB0
#define SERVO  PB1

/* Satu pulsa servo (0° atau 90°), lalu jeda ±18 ms sampai pulsa berikutnya. */
static void pulsa(uint8_t terbuka) {
  PORTB |= (1 << SERVO);
  if (terbuka) {
    _delay_us(1450);
  } else {
    _delay_us(500);
  }
  PORTB &= ~(1 << SERVO);
  _delay_ms(18);
}

int main(void) {
  uint8_t terbuka = 0;
  uint8_t sebelumnya = 1;

  DDRB |= (1 << SERVO);
  PORTB |= (1 << TOMBOL);

  while (1) {
    uint8_t sekarang = PINB & (1 << TOMBOL) ? 1 : 0;
    if (sebelumnya == 1 && sekarang == 0) {
      terbuka = !terbuka;
    }
    sebelumnya = sekarang;
    pulsa(terbuka);
  }
}
