#include <avr/io.h>
#include <util/delay.h>

#define LED     PB1
#define LANGKAH 100
#define ULANG   5

/* Menunggu n × 20 µs. _delay_us butuh angka tetap, jadi diulang n kali. */
static void tunggu(uint8_t n) {
  uint8_t i;
  for (i = 0; i < n; i++) {
    _delay_us(20);
  }
}

/* Satu periode PWM 2 ms: menyala selama "terang" langkah, padam sisanya. */
static void pwm(uint8_t terang) {
  if (terang > 0) {
    PORTB |= (1 << LED);
  }
  tunggu(terang);
  PORTB &= ~(1 << LED);
  tunggu(LANGKAH - terang);
}

static void tahan(uint8_t terang) {
  uint8_t k;
  for (k = 0; k < ULANG; k++) {
    pwm(terang);
  }
}

int main(void) {
  uint8_t t;
  DDRB |= (1 << LED);
  while (1) {
    for (t = 0; t < LANGKAH; t++) {
      tahan(t);
    }
    for (t = LANGKAH; t > 0; t--) {
      tahan(t);
    }
  }
}
