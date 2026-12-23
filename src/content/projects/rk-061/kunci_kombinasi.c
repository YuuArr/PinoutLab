#include <avr/io.h>
#include <util/delay.h>

#define HIJAU    PB1
#define MERAH    PB2
#define BUZZER   PB3
#define TOMBOL_B PB4
#define TOMBOL_A PB5
#define PANJANG  4

const char* KODE = "ABBA";

static void bunyi(uint8_t n) {
  uint8_t i;
  PORTB |= (1 << BUZZER);
  for (i = 0; i < n; i++) {
    _delay_ms(10);
  }
  PORTB &= ~(1 << BUZZER);
}

int main(void) {
  uint8_t urutan = 0;
  uint8_t cocok = 1;
  uint8_t lamaA = 1;
  uint8_t lamaB = 1;

  DDRB |= (1 << HIJAU) | (1 << MERAH) | (1 << BUZZER);
  PORTB |= (1 << TOMBOL_A) | (1 << TOMBOL_B);

  while (1) {
    uint8_t a = (PINB >> TOMBOL_A) & 1;
    uint8_t b = (PINB >> TOMBOL_B) & 1;
    char huruf = 0;
    if (lamaA == 1 && a == 0) {
      huruf = 'A';
    }
    if (lamaB == 1 && b == 0) {
      huruf = 'B';
    }
    lamaA = a;
    lamaB = b;

    if (huruf != 0) {
      if (huruf != KODE[urutan]) {
        cocok = 0;
      }
      urutan++;
      bunyi(3);
    }

    if (urutan == PANJANG) {
      if (cocok) {
        PORTB |= (1 << HIJAU);
        _delay_ms(2000);
        PORTB &= ~(1 << HIJAU);
      } else {
        PORTB |= (1 << MERAH);
        bunyi(100);
        PORTB &= ~(1 << MERAH);
      }
      urutan = 0;
      cocok = 1;
    }
    _delay_ms(10);
  }
}
