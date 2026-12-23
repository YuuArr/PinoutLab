#include <avr/io.h>
#include <util/delay.h>

#define MERAH  PB1
#define HIJAU  PB2
#define BUZZER PB3
#define TOMBOL PB5

static void tunggu_ms(uint16_t ms) {
  while (ms--) {
    _delay_ms(1);
  }
}

static void bip(void) {
  PORTB |= (1 << BUZZER);
  _delay_ms(50);
  PORTB &= ~(1 << BUZZER);
}

int main(void) {
  DDRB |= (1 << MERAH) | (1 << HIJAU) | (1 << BUZZER);
  PORTB |= (1 << TOMBOL) | (1 << MERAH);

  while (1) {
    if (!(PINB & (1 << TOMBOL))) {
      tunggu_ms(2000);
      PORTB = (PORTB & ~(1 << MERAH)) | (1 << HIJAU);
      for (uint8_t i = 0; i < 10; i++) {
        bip();
        tunggu_ms(450);
      }
      for (uint8_t i = 0; i < 6; i++) {
        PORTB ^= (1 << HIJAU);
        tunggu_ms(250);
      }
      PORTB = (PORTB & ~(1 << HIJAU)) | (1 << MERAH);
    }
    _delay_ms(10);
  }
}
