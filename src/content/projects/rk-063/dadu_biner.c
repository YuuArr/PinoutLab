#include <avr/io.h>
#include <util/delay.h>

#define TOMBOL     PB5
#define MASKER_LED 0x0E

static void tampilkan(uint8_t angka) {
  PORTB = (PORTB & ~MASKER_LED) | (angka << 1);
}

int main(void) {
  uint8_t angka = 0;
  DDRB |= MASKER_LED;
  PORTB |= (1 << TOMBOL);

  while (1) {
    if (!(PINB & (1 << TOMBOL))) {
      angka = angka % 6 + 1;
      tampilkan(angka);
    }
    _delay_ms(10);
  }
}
