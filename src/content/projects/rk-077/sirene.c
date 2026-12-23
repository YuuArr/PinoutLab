#include <avr/io.h>
#include <util/delay.h>

#define MERAH  PB1
#define BIRU   PB2
#define BUZZER PB3
#define AWAL   100
#define AKHIR  25
#define GETAR  8

static void tunda_10us(uint16_t n) {
  while (n--) {
    _delay_us(10);
  }
}

static void bunyi(uint16_t setengah) {
  for (uint8_t i = 0; i < GETAR; i++) {
    PORTB ^= (1 << BUZZER);
    tunda_10us(setengah);
  }
}

int main(void) {
  DDRB |= (1 << MERAH) | (1 << BIRU) | (1 << BUZZER);

  while (1) {
    PORTB = (PORTB & ~(1 << BIRU)) | (1 << MERAH);
    for (uint16_t p = AWAL; p > AKHIR; p--) {
      bunyi(p);
    }
    PORTB = (PORTB & ~(1 << MERAH)) | (1 << BIRU);
    for (uint16_t p = AKHIR; p < AWAL; p++) {
      bunyi(p);
    }
  }
}
