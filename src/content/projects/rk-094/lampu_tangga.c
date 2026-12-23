#include <avr/io.h>
#include <util/delay.h>

#define LAMPU      PB1
#define TOMBOL     PB5
#define DETAK_MS   10
#define LAMA_NYALA 500 /* 500 × 10 ms = 5 detik */

int main(void) {
  uint16_t sisa = 0;
  uint8_t sebelumnya = 1;

  DDRB |= (1 << LAMPU);
  PORTB |= (1 << TOMBOL);

  while (1) {
    uint8_t sekarang = (PINB >> TOMBOL) & 1;
    if (sebelumnya == 1 && sekarang == 0) {
      sisa = LAMA_NYALA;
    }
    sebelumnya = sekarang;

    if (sisa > 0) {
      PORTB |= (1 << LAMPU);
      sisa--;
    } else {
      PORTB &= ~(1 << LAMPU);
    }
    _delay_ms(DETAK_MS);
  }
}
