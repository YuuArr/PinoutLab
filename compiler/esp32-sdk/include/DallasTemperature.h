// DallasTemperature tiruan untuk ESP32: simulator menjawab dengan suhu slider bila probe tersambung dan bertenaga.
#pragma once
#include "Arduino.h"
#include "OneWire.h"

#define DEVICE_DISCONNECTED_C -127
#define DEVICE_DISCONNECTED_F -196.6
#define DEVICE_DISCONNECTED_RAW -7040

typedef uint8_t DeviceAddress[8];

class DallasTemperature {
 public:
  DallasTemperature() {}
  explicit DallasTemperature(OneWire* wire) : wire_(wire) {}
  void setOneWire(OneWire* wire) { wire_ = wire; }
  void begin() { count_ = (uint8_t)rk_ds18b20(wire_->pin(), 0); }
  uint8_t getDeviceCount() { return count_; }
  uint8_t getDS18Count() { return count_; }
  bool getAddress(uint8_t* addr, uint8_t index) {
    if (index >= count_) return false;
    const uint8_t rom[7] = {0x28, (uint8_t)(0x10 + index), 0x2A, 0x5C, 0x05, 0x05, 0x00};
    for (int i = 0; i < 7; i++) addr[i] = rom[i];
    addr[7] = OneWire::crc8(addr, 7);
    return true;
  }
  bool isConnected(const uint8_t*) { return rk_ds18b20(wire_->pin(), 0) > 0; }
  uint8_t getResolution() { return bits_; }
  uint8_t getResolution(const uint8_t*) { return bits_; }
  void setResolution(uint8_t bits) { bits_ = bits < 9 ? 9 : bits > 12 ? 12 : bits; }
  bool setResolution(const uint8_t*, uint8_t bits, bool = false) {
    setResolution(bits);
    return true;
  }
  void setWaitForConversion(bool wait) { wait_ = wait; }
  bool getWaitForConversion() { return wait_; }
  bool isConversionComplete() { return millis() - started_ >= millisToWaitForConversion(bits_); }
  void requestTemperatures() {
    started_ = millis();
    if (wait_) delay(millisToWaitForConversion(bits_));
  }
  bool requestTemperaturesByAddress(const uint8_t*) {
    requestTemperatures();
    return true;
  }
  bool requestTemperaturesByIndex(uint8_t) {
    requestTemperatures();
    return true;
  }
  float getTempCByIndex(uint8_t index) {
    if (index >= (uint8_t)rk_ds18b20(wire_->pin(), 0)) return DEVICE_DISCONNECTED_C;
    double c = rk_ds18b20(wire_->pin(), 1);
    if (isnan(c)) return DEVICE_DISCONNECTED_C;
    float step = 0.0625f * (1 << (12 - bits_));
    return round(c / step) * step;
  }
  float getTempC(const uint8_t*) { return getTempCByIndex(0); }
  float getTempF(const uint8_t* a) { return toFahrenheit(getTempC(a)); }
  float getTempFByIndex(uint8_t i) { return toFahrenheit(getTempCByIndex(i)); }
  static float toFahrenheit(float c) { return c * 1.8f + 32.0f; }
  static float toCelsius(float f) { return (f - 32.0f) * 0.555555556f; }
  static uint16_t millisToWaitForConversion(uint8_t bits) { return bits == 9 ? 94 : bits == 10 ? 188 : bits == 11 ? 375 : 750; }

 private:
  OneWire* wire_ = 0;
  uint8_t count_ = 0;
  uint8_t bits_ = 12;
  bool wait_ = true;
  unsigned long started_ = 0;
};
