// Motor stepper dua tombol arah: ULN2003 dan 28BYJ-48 dengan register ATmega328P
#include <avr/io.h>
#include <util/delay.h>
#include <stdint.h>

// IN1..IN4 di PC0..PC3 (pin 23-26). Tombol searah di PB1 (pin 15), berlawanan di PB2 (pin 16).
static const uint8_t URUTAN[8] = {0x01, 0x03, 0x02, 0x06, 0x04, 0x0C, 0x08, 0x09};

int main(void) {
  DDRC = 0x0F;
  PORTB = _BV(PB1) | _BV(PB2);
  uint8_t fase = 0;

  for (;;) {
    uint8_t maju = !(PINB & _BV(PB1));
    uint8_t mundur = !(PINB & _BV(PB2));

    if (maju && !mundur) {
      fase = (fase + 1) & 7;
    } else if (mundur && !maju) {
      fase = (fase + 7) & 7;
    } else {
      // Tidak ada tombol: kumparan dilepas supaya motor dan driver tidak panas.
      PORTC = 0;
      continue;
    }
    PORTC = URUTAN[fase];
    _delay_ms(2);
  }
}
