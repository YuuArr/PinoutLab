// OneWire tiruan untuk ESP32: hanya menyimpan pin. DallasTemperature membaca probe lewat simulator.
#pragma once
#include "Arduino.h"

class OneWire {
 public:
  OneWire() {}
  explicit OneWire(uint8_t pin) : pin_(pin) {}
  void begin(uint8_t pin) { pin_ = pin; }
  uint8_t pin() const { return pin_; }
  uint8_t reset() { return rk_ds18b20(pin_, 0) > 0 ? 1 : 0; }
  void reset_search() {}
  static uint8_t crc8(const uint8_t* addr, uint8_t len) {
    uint8_t crc = 0;
    while (len--) {
      uint8_t in = *addr++;
      for (uint8_t i = 8; i; i--) {
        uint8_t mix = (crc ^ in) & 1;
        crc >>= 1;
        if (mix) crc ^= 0x8C;
        in >>= 1;
      }
    }
    return crc;
  }

 private:
  uint8_t pin_ = 0;
};
