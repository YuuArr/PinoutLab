#include <avr/io.h>
#include <util/delay.h>

#define LAMPU  PB1
#define BUZZER PB5

/* Setengah periode do, re, mi, fa, sol, la, si, do tinggi, dalam satuan 10 µs. */
const uint8_t NADA[8] = {96, 85, 76, 72, 64, 57, 51, 48};

static void tunda_10us(uint8_t n) {
  while (n--) {
    _delay_us(10);
  }
}

/* Satu nada selama ± 250 ms: 25000 × 10 µs dibagi setengah periode. */
static void bunyikan(uint8_t setengah) {
  uint16_t balikan = 25000 / setengah;
  while (balikan--) {
    PORTB ^= (1 << BUZZER);
    tunda_10us(setengah);
  }
  PORTB &= ~(1 << BUZZER);
}

int main(void) {
  DDRB |= (1 << LAMPU) | (1 << BUZZER);

  while (1) {
    for (uint8_t i = 0; i < 8; i++) {
      PORTB |= (1 << LAMPU);
      bunyikan(NADA[i]);
      PORTB &= ~(1 << LAMPU);
      _delay_ms(50);
    }
    _delay_ms(1000);
  }
}
