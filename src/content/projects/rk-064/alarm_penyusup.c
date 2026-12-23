#include <avr/io.h>
#include <util/delay.h>

#define HIJAU  PB1
#define MERAH  PB2
#define ECHO   PB3
#define TRIG   PB4
#define BATAS_CM 50

/* Lama ECHO HIGH dalam kelipatan ±10 µs; 0 bila tidak ada pantulan. */
static uint16_t ukur(void) {
  uint16_t n = 0;
  PORTB |= (1 << TRIG);
  _delay_us(10);
  PORTB &= ~(1 << TRIG);
  while (!(PINB & (1 << ECHO))) {
    _delay_us(10);
    if (++n > 3000) {
      return 0;
    }
  }
  n = 0;
  while (PINB & (1 << ECHO)) {
    _delay_us(10);
    n++;
  }
  return n;
}

static void tanda_bahaya(void) {
  uint8_t i;
  PORTB &= ~(1 << HIJAU);
  for (i = 0; i < 5; i++) {
    PORTB |= (1 << MERAH);
    _delay_ms(100);
    PORTB &= ~(1 << MERAH);
    _delay_ms(100);
  }
}

int main(void) {
  DDRB |= (1 << HIJAU) | (1 << MERAH) | (1 << TRIG);
  while (1) {
    uint16_t cm = ukur() / 6;
    if (cm > 0 && cm < BATAS_CM) {
      tanda_bahaya();
    } else {
      PORTB |= (1 << HIJAU);
      _delay_ms(100);
    }
  }
}
