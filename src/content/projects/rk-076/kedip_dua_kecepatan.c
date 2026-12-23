#include <avr/io.h>
#include <util/delay.h>

#define LED      PB1
#define TOMBOL   PB5
#define DETAK_MS 10

/* Lama setengah kedipan dalam detak 10 ms: lambat 500 ms, cepat 100 ms. */
const uint8_t SETENGAH[2] = {50, 10};

int main(void) {
  uint8_t cepat = 0;
  uint8_t detak = 0;
  uint8_t sebelumnya = 1;

  DDRB |= (1 << LED);
  PORTB |= (1 << TOMBOL);

  while (1) {
    uint8_t sekarang = (PINB >> TOMBOL) & 1;
    if (sebelumnya == 1 && sekarang == 0) {
      cepat = !cepat;
      detak = 0;
    }
    sebelumnya = sekarang;

    detak++;
    if (detak >= SETENGAH[cepat]) {
      detak = 0;
      PORTB ^= (1 << LED);
    }
    _delay_ms(DETAK_MS);
  }
}
