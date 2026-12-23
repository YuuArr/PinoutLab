#include <avr/io.h>
#include <util/delay.h>

#define MERAH  PB1
#define HIJAU  PB2
#define TOMBOL PB5
#define KEDUA  ((1 << MERAH) | (1 << HIJAU))

int main(void) {
  uint8_t acak = 0;
  uint8_t sebelumnya = 1;

  DDRB |= KEDUA;
  PORTB |= (1 << TOMBOL);

  while (1) {
    acak++;
    uint8_t sekarang = (PINB >> TOMBOL) & 1;
    if (sebelumnya == 1 && sekarang == 0) {
      for (uint8_t i = 0; i < 6; i++) {
        PORTB = (PORTB & ~KEDUA) | ((i & 1) ? (1 << HIJAU) : (1 << MERAH));
        _delay_ms(100);
      }
      PORTB &= ~KEDUA;
      PORTB |= (acak & 1) ? (1 << MERAH) : (1 << HIJAU);
    }
    sebelumnya = sekarang;
    _delay_ms(1);
  }
}
