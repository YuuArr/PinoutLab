#include <avr/io.h>
#include <util/delay.h>

#define BUZZER PB1
#define ECHO   PB3
#define TRIG   PB4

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

int main(void) {
  DDRB |= (1 << TRIG) | (1 << BUZZER);
  while (1) {
    uint16_t cm = ukur() / 6;
    if (cm == 0 || cm > 30) {
      PORTB &= ~(1 << BUZZER);
      _delay_ms(200);
    } else if (cm < 10) {
      PORTB |= (1 << BUZZER);
      _delay_ms(200);
    } else {
      PORTB |= (1 << BUZZER);
      _delay_ms(100);
      PORTB &= ~(1 << BUZZER);
      _delay_ms(200);
    }
  }
}
