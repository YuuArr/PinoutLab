#include <avr/io.h>
#include <util/delay.h>

#define LAMPU  PB1
#define BUZZER PB3
#define TOMBOL PB5

/* Membalik pin buzzer sebanyak `balikan` kali, tiap setengah periode `setengah` × 10 µs. */
static void nada(uint16_t setengah, uint16_t balikan) {
  while (balikan--) {
    PORTB ^= (1 << BUZZER);
    for (uint16_t i = 0; i < setengah; i++) {
      _delay_us(10);
    }
  }
  PORTB &= ~(1 << BUZZER);
}

int main(void) {
  DDRB |= (1 << LAMPU) | (1 << BUZZER);
  PORTB |= (1 << TOMBOL);

  while (1) {
    if (!(PINB & (1 << TOMBOL))) {
      PORTB |= (1 << LAMPU);
      nada(50, 600); /* "ting": 1000 Hz selama 0,3 detik */
      nada(80, 375); /* "tong": 625 Hz selama 0,3 detik */
      PORTB &= ~(1 << LAMPU);
      while (!(PINB & (1 << TOMBOL))) {
        _delay_ms(10);
      }
    }
    _delay_ms(10);
  }
}
