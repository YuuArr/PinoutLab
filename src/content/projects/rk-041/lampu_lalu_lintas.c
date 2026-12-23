#include <avr/io.h>
#include <util/delay.h>

#define HIJAU  PB1
#define KUNING PB2
#define MERAH  PB3
#define SEMUA  ((1 << MERAH) | (1 << KUNING) | (1 << HIJAU))

static void nyalakan(uint8_t lampu) {
  PORTB = (PORTB & ~SEMUA) | lampu;
}

int main(void) {
  DDRB |= SEMUA;
  while (1) {
    nyalakan(1 << MERAH);
    _delay_ms(3000);
    nyalakan(1 << HIJAU);
    _delay_ms(3000);
    nyalakan(1 << KUNING);
    _delay_ms(1000);
  }
}
