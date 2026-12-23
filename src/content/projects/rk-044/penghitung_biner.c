#include <avr/io.h>
#include <util/delay.h>

#define TOMBOL     PB5
#define MASKER_LED 0x0E

int main(void) {
  uint8_t hitungan = 0;
  uint8_t sebelumnya = 1;
  DDRB |= MASKER_LED;
  PORTB |= (1 << TOMBOL);

  while (1) {
    uint8_t sekarang = (PINB >> TOMBOL) & 1;
    if (sebelumnya == 1 && sekarang == 0) {
      hitungan = (hitungan + 1) & 0x07;
      PORTB = (PORTB & ~MASKER_LED) | (hitungan << 1);
    }
    sebelumnya = sekarang;
    _delay_ms(20);
  }
}
