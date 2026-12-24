// Alarm kebakaran: sensor api, buzzer, dan LED di ATmega328P (8 MHz)
#define F_CPU 8000000UL
#include <avr/io.h>
#include <util/delay.h>
#include <stdbool.h>

// PD2 (pin 4) = DO sensor api, aktif LOW
// PB1 (pin 15) = LED merah, PB2 (pin 16) = LED hijau, PB3 (pin 17) = buzzer

static bool adaApi(void) {
  return (PIND & (1 << PD2)) == 0;
}

int main(void) {
  DDRB |= (1 << PB1) | (1 << PB2) | (1 << PB3);
  DDRD &= ~(1 << PD2);
  PORTD &= ~(1 << PD2);   // modul sudah punya pull-up sendiri

  while (1) {
    if (adaApi()) {
      PORTB &= ~(1 << PB2);
      // Sirine dua nada: 1 kHz lalu 2 kHz, LED merah berkedip.
      PORTB |= (1 << PB1);
      for (int i = 0; i < 100; i++) {
        PORTB ^= (1 << PB3);
        _delay_us(500);
      }
      PORTB &= ~(1 << PB1);
      for (int i = 0; i < 200; i++) {
        PORTB ^= (1 << PB3);
        _delay_us(250);
      }
    } else {
      PORTB &= ~((1 << PB3) | (1 << PB1));
      PORTB |= (1 << PB2);
      _delay_ms(50);
    }
  }
}
