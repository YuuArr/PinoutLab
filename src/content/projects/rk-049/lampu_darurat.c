#include <avr/io.h>
#include <util/delay.h>

#define MERAH   PB1
#define BIRU    PB2
#define BUZZER  PB3
#define TOMBOL  PB5
#define KELUARAN ((1 << MERAH) | (1 << BIRU) | (1 << BUZZER))
#define DETAK_MS 10
#define SIKLUS   50

/* Pola lampu dan bunyi menurut detak ke-n dalam satu siklus 500 ms. */
static void pola(uint8_t n) {
  uint8_t keluar = 0;
  if (n < SIKLUS / 2) {
    keluar |= (1 << MERAH);
  } else {
    keluar |= (1 << BIRU);
  }
  if (n % (SIKLUS / 2) < 10) {
    keluar |= (1 << BUZZER);
  }
  PORTB = (PORTB & ~KELUARAN) | keluar;
}

int main(void) {
  uint8_t aktif = 0;
  uint8_t sebelumnya = 1;
  uint8_t detak = 0;
  DDRB |= KELUARAN;
  PORTB |= (1 << TOMBOL);

  while (1) {
    uint8_t sekarang = (PINB >> TOMBOL) & 1;
    if (sebelumnya == 1 && sekarang == 0) {
      aktif = !aktif;
      detak = 0;
    }
    sebelumnya = sekarang;

    if (aktif) {
      pola(detak);
      detak = (detak + 1) % SIKLUS;
    } else {
      PORTB &= ~KELUARAN;
    }
    _delay_ms(DETAK_MS);
  }
}
