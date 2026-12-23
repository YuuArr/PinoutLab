#include <avr/io.h>
#include <util/delay.h>

#define LED    PB1
#define TOMBOL PB5

int main(void) {
  DDRB |= (1 << LED);
  DDRB &= ~(1 << TOMBOL);
  PORTB |= (1 << TOMBOL);

  while (1) {
    if (!(PINB & (1 << TOMBOL))) {
      PORTB |= (1 << LED);
    } else {
      PORTB &= ~(1 << LED);
    }
    _delay_ms(10);
  }
}
