#include <avr/io.h>
#include <util/delay.h>

#define MERAH    PB1
#define HIJAU    PB2
#define BUZZER   PB3
#define TOMBOL   PB5
#define KELUARAN ((1 << MERAH) | (1 << HIJAU) | (1 << BUZZER))
#define DETAK_MS 10
#define NYALA    5

/* Jumlah detak 10 ms per ketukan: 60, 90, dan 120 ketukan per menit. */
const uint8_t TEMPO[3] = {100, 67, 50};

int main(void) {
  uint8_t pilihan = 0;
  uint8_t detak = 0;
  uint8_t ketukan = 0;
  uint8_t sebelumnya = 1;

  DDRB |= KELUARAN;
  PORTB |= (1 << TOMBOL);

  while (1) {
    uint8_t sekarang = (PINB >> TOMBOL) & 1;
    if (sebelumnya == 1 && sekarang == 0) {
      pilihan = (pilihan + 1) % 3;
      detak = 0;
      ketukan = 0;
    }
    sebelumnya = sekarang;

    if (detak == 0) {
      if (ketukan == 0) {
        PORTB |= (1 << MERAH) | (1 << BUZZER);
      } else {
        PORTB |= (1 << HIJAU) | (1 << BUZZER);
      }
    }
    if (detak == NYALA) {
      PORTB &= ~KELUARAN;
    }

    detak++;
    if (detak >= TEMPO[pilihan]) {
      detak = 0;
      ketukan = (ketukan + 1) % 4;
    }
    _delay_ms(DETAK_MS);
  }
}
