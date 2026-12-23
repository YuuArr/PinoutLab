#include <avr/io.h>
#include <util/delay.h>

#define JEDA_MS 100

int main(void) {
  uint8_t i;
  DDRB |= 0x3E;
  while (1) {
    for (i = 1; i <= 5; i++) {
      PORTB = (1 << i);
      _delay_ms(JEDA_MS);
    }
    for (i = 4; i >= 2; i--) {
      PORTB = (1 << i);
      _delay_ms(JEDA_MS);
    }
  }
}
