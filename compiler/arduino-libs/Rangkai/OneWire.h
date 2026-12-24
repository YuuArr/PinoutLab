// OneWire versi Rangkai: API sama dengan OneWire 2.3 (Paul Stoffregen), pewaktuan slot mengikuti datasheet DS18B20.
#pragma once
#include <Arduino.h>

class OneWire {
 public:
  OneWire() {}
  explicit OneWire(uint8_t pin) { begin(pin); }
  void begin(uint8_t pin);
  /** 1 = ada perangkat yang menjawab dengan pulsa kehadiran. */
  uint8_t reset();
  void select(const uint8_t rom[8]);
  void skip();
  void write(uint8_t v, uint8_t power = 0);
  void write_bytes(const uint8_t* buf, uint16_t count, bool power = 0);
  uint8_t read();
  void read_bytes(uint8_t* buf, uint16_t count);
  void write_bit(uint8_t v);
  uint8_t read_bit();
  void depower();
  void reset_search();
  void target_search(uint8_t family_code);
  bool search(uint8_t* newAddr, bool search_mode = true);
  static uint8_t crc8(const uint8_t* addr, uint8_t len);

 private:
  volatile uint8_t* mode_ = 0;
  volatile uint8_t* out_ = 0;
  volatile uint8_t* in_ = 0;
  uint8_t mask_ = 0;
  uint8_t rom_[8];
  uint8_t lastDiscrepancy_ = 0;
  uint8_t lastFamilyDiscrepancy_ = 0;
  bool lastDevice_ = false;
  void low();
  void release();
  void high();
  bool sense() { return (*in_ & mask_) != 0; }
};
