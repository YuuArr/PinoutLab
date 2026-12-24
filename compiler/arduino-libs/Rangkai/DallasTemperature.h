// DallasTemperature versi Rangkai: API sama dengan DallasTemperature 3.9 (Miles Burton) untuk DS18B20.
#pragma once
#include <Arduino.h>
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
  void begin();
  uint8_t getDeviceCount() { return count_; }
  uint8_t getDS18Count() { return count_; }
  bool validAddress(const uint8_t* addr) { return OneWire::crc8(addr, 7) == addr[7]; }
  bool validFamily(const uint8_t* addr) { return addr[0] == 0x28 || addr[0] == 0x10 || addr[0] == 0x22 || addr[0] == 0x3B; }
  bool getAddress(uint8_t* addr, uint8_t index);
  bool isConnected(const uint8_t* addr);
  uint8_t getResolution();
  uint8_t getResolution(const uint8_t* addr);
  void setResolution(uint8_t bits);
  bool setResolution(const uint8_t* addr, uint8_t bits, bool skipGlobalCalc = false);
  void setWaitForConversion(bool wait) { wait_ = wait; }
  bool getWaitForConversion() { return wait_; }
  bool isConversionComplete();
  void requestTemperatures();
  bool requestTemperaturesByAddress(const uint8_t* addr);
  bool requestTemperaturesByIndex(uint8_t index);
  int16_t getTemp(const uint8_t* addr);
  float getTempC(const uint8_t* addr);
  float getTempF(const uint8_t* addr) { return toFahrenheit(getTempC(addr)); }
  float getTempCByIndex(uint8_t index);
  float getTempFByIndex(uint8_t index) { return toFahrenheit(getTempCByIndex(index)); }
  static float toFahrenheit(float c) { return c * 1.8f + 32.0f; }
  static float toCelsius(float f) { return (f - 32.0f) * 0.555555556f; }
  static uint16_t millisToWaitForConversion(uint8_t bits);

 private:
  OneWire* wire_ = 0;
  uint8_t count_ = 0;
  uint8_t bits_ = 9;
  bool wait_ = true;
  bool readScratchPad(const uint8_t* addr, uint8_t* pad);
  void blockTillConversionComplete(uint8_t bits);
};
