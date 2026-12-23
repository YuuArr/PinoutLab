// Wire (I2C) tiruan: setiap transaksi tulis diteruskan ke komponen virtual di simulator.
#pragma once
#include "Arduino.h"

class TwoWire {
 public:
  void begin() {}
  void begin(int sda, int scl, uint32_t = 100000) { sda_ = sda; scl_ = scl; }
  void setClock(uint32_t) {}
  void beginTransmission(int addr) { addr_ = addr; n_ = 0; }
  size_t write(uint8_t b) {
    if (n_ < sizeof buf_) buf_[n_++] = b;
    return 1;
  }
  size_t write(const uint8_t* p, size_t n) {
    for (size_t i = 0; i < n; i++) write(p[i]);
    return n;
  }
  uint8_t endTransmission(bool = true) { return (uint8_t)rk_i2c_write(sda_, scl_, addr_, buf_, n_); }
  /** Pembacaan I2C belum didukung komponen virtual. */
  uint8_t requestFrom(int, int) { return 0; }
  int available() { return 0; }
  int read() { return -1; }

 private:
  int sda_ = 21, scl_ = 22, addr_ = 0;
  uint8_t buf_[32];
  size_t n_ = 0;
};
extern TwoWire Wire;
