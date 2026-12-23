#include <avr/io.h>
#include <util/delay.h>

#define SERVO PB1
#define ULANG 50

/* Satu pulsa servo, lalu jeda ±18 ms sampai pulsa berikutnya. */
static void pulsa(uint8_t posisi) {
  PORTB |= (1 << SERVO);
  if (posisi == 0) {
    _delay_us(500);
  } else if (posisi == 1) {
    _delay_us(1450);
  } else {
    _delay_us(2400);
  }
  PORTB &= ~(1 << SERVO);
  _delay_ms(18);
}

static void putar(uint8_t posisi) {
  uint8_t k;
  for (k = 0; k < ULANG; k++) {
    pulsa(posisi);
  }
}

int main(void) {
  DDRB |= (1 << SERVO);
  while (1) {
    putar(0);
    putar(1);
    putar(2);
    putar(1);
  }
}
