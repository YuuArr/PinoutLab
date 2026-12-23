#include <avr/io.h>
#include <util/delay.h>

#define LED    PB1
#define BUZZER PB5
#define TITIK  200

static void tanda(uint8_t panjang) {
  PORTB |= (1 << LED) | (1 << BUZZER);
  if (panjang) {
    _delay_ms(3 * TITIK);
  } else {
    _delay_ms(TITIK);
  }
  PORTB &= ~((1 << LED) | (1 << BUZZER));
  _delay_ms(TITIK);
}

static void huruf(const char* kode) {
  uint8_t i;
  for (i = 0; kode[i] != '\0'; i++) {
    tanda(kode[i] == '-');
  }
  _delay_ms(2 * TITIK);
}

int main(void) {
  DDRB |= (1 << LED) | (1 << BUZZER);
  while (1) {
    huruf("...");
    huruf("---");
    huruf("...");
    _delay_ms(2000);
  }
}
