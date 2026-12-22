// Arduino-ESP32 tiruan untuk simulator Rangkai. Hanya API di daftar dukungan yang tersedia.
#pragma once
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include "rk_host.h"
#include "Print.h"
#include "WString.h"

typedef uint8_t byte;
typedef bool boolean;
typedef unsigned int word;

#define HIGH 1
#define LOW 0
#define INPUT 0x01
#define OUTPUT 0x03
#define INPUT_PULLUP 0x05
#define INPUT_PULLDOWN 0x09
#define LED_BUILTIN 2
#define PI 3.1415926535897932384626433832795
#define DEG_TO_RAD 0.017453292519943295769236907684886
#define RAD_TO_DEG 57.295779513082320876798154814105
#define A0 36
#define A3 39
#define A4 32
#define A5 33
#define A6 34
#define A7 35

inline void pinMode(int pin, int mode) { rk_pin_mode(pin, mode); }
inline void digitalWrite(int pin, int v) { rk_pin_write(pin, v ? 1 : 0); }
inline int digitalRead(int pin) { return rk_pin_read(pin); }
inline int analogRead(int pin) { return rk_adc_read(pin); }
/** analogWrite ESP32 (core 2.x+): PWM 1 kHz, resolusi 8 bit. */
inline void analogWrite(int pin, int v) { rk_pwm_set(pin, 1000, (v < 0 ? 0 : v > 255 ? 255 : v) * 10000.0 / 255.0); }
inline unsigned long micros() { return (unsigned long)rk_clock_us(); }
inline unsigned long millis() { return (unsigned long)(rk_clock_us() / 1000.0); }
inline void delay(unsigned long ms) { rk_sleep_us(ms * 1000.0); }
inline void delayMicroseconds(unsigned int us) { rk_sleep_us(us); }
inline void yield() { rk_sleep_us(0); }
inline unsigned long pulseIn(int pin, int level, unsigned long timeout = 1000000UL) { return (unsigned long)rk_pulse_in(pin, level, timeout); }
inline void tone(int pin, unsigned int freq, unsigned long duration = 0) {
  rk_tone_set(pin, freq);
  if (duration) { rk_sleep_us(duration * 1000.0); rk_tone_set(pin, 0); }
}
inline void noTone(int pin) { rk_tone_set(pin, 0); }

/** LEDC API core 2.x. */
double ledcSetup(int channel, double freq, int bits);
void ledcAttachPin(int pin, int channel);
void ledcWrite(int channelOrPin, uint32_t duty);
void ledcDetachPin(int pin);
/** LEDC API core 3.x: kanal = pin. */
bool ledcAttach(int pin, double freq, int bits);

inline long map(long x, long in_min, long in_max, long out_min, long out_max) {
  return (x - in_min) * (out_max - out_min) / (in_max - in_min) + out_min;
}
#define constrain(amt, low, high) ((amt) < (low) ? (low) : ((amt) > (high) ? (high) : (amt)))
#ifndef min
#define min(a, b) ((a) < (b) ? (a) : (b))
#endif
#ifndef max
#define max(a, b) ((a) > (b) ? (a) : (b))
#endif
#define sq(x) ((x) * (x))
inline long random(long howbig) { return howbig <= 0 ? 0 : (long)(rk_rand_u32() % (uint32_t)howbig); }
inline long random(long lo, long hi) { return hi <= lo ? lo : lo + random(hi - lo); }
inline void randomSeed(unsigned long) {}
#define bitRead(v, b) (((v) >> (b)) & 0x01)
#define bitSet(v, b) ((v) |= (1UL << (b)))
#define bitClear(v, b) ((v) &= ~(1UL << (b)))
#define bit(b) (1UL << (b))

class HardwareSerial : public Stream {
 public:
  void begin(unsigned long) {}
  void end() {}
  using Print::write;
  size_t write(const uint8_t* p, size_t n) override { rk_serial_write((const char*)p, n); return n; }
  int available() override { return rk_serial_avail(); }
  int read() override { return rk_serial_read(); }
  operator bool() const { return true; }
};
extern HardwareSerial Serial;

void setup();
void loop();
