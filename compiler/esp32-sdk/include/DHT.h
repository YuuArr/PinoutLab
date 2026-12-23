// DHT tiruan untuk ESP32: simulator menjawab dengan nilai slider bila sensor tersambung dan bertenaga.
#pragma once
#include "Arduino.h"

#define DHT11 11
#define DHT21 21
#define DHT22 22
#define AM2301 21
#define AM2302 22

class DHT {
 public:
  DHT(uint8_t pin, uint8_t type, uint8_t = 6) : pin_(pin), type_(type) {}
  void begin(uint8_t = 55) {}
  float readTemperature(bool fahrenheit = false, bool = false) {
    double t = rk_dht_read(pin_, 0);
    if (type_ == DHT11 && !isnan(t)) t = round(t);
    return fahrenheit ? convertCtoF(t) : t;
  }
  float readHumidity(bool = false) {
    double h = rk_dht_read(pin_, 1);
    return type_ == DHT11 && !isnan(h) ? round(h) : h;
  }
  float convertCtoF(float c) { return c * 1.8f + 32; }
  float convertFtoC(float f) { return (f - 32) * 0.55555f; }
  float computeHeatIndex(float t, float h, bool isFahrenheit = true) {
    float tf = isFahrenheit ? t : convertCtoF(t);
    float hi = 0.5f * (tf + 61.0f + ((tf - 68.0f) * 1.2f) + (h * 0.094f));
    if (hi > 79) {
      hi = -42.379f + 2.04901523f * tf + 10.14333127f * h - 0.22475541f * tf * h - 0.00683783f * tf * tf - 0.05481717f * h * h +
           0.00122874f * tf * tf * h + 0.00085282f * tf * h * h - 0.00000199f * tf * tf * h * h;
    }
    return isFahrenheit ? hi : convertFtoC(hi);
  }

 private:
  uint8_t pin_, type_;
};
