#include <avr/io.h>
#include <util/delay.h>

#define TOMBOL PB0
#define SERVO  PB1

/* Lebar pulsa untuk 0°, 45°, 90°, 135°, dan 180°, dalam satuan 10 µs (0,5–2,4 ms). */
const uint8_t LEBAR[5] = {50, 97, 145, 192, 240};

static void pulsa(uint8_t lebar) {
  PORTB |= (1 << SERVO);
  while (lebar--) {
    _delay_us(10);
  }
  PORTB &= ~(1 << SERVO);
  _delay_ms(18);
}

int main(void) {
  uint8_t posisi = 0;
  uint8_t sebelumnya = 1;

  DDRB |= (1 << SERVO);
  PORTB |= (1 << TOMBOL);

  while (1) {
    uint8_t sekarang = PINB & (1 << TOMBOL) ? 1 : 0;
    if (sebelumnya == 1 && sekarang == 0) {
      posisi = (posisi + 1) % 5;
    }
    sebelumnya = sekarang;
    pulsa(LEBAR[posisi]);
  }
}
