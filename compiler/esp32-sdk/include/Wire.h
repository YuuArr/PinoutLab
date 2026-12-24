// Wire (I2C) tiruan: setiap transaksi diteruskan ke komponen virtual di simulator.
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
  uint8_t requestFrom(int addr, int n, int = 1) {
    if (n > (int)sizeof rx_) n = sizeof rx_;
    rxLen_ = (size_t)rk_i2c_read(sda_, scl_, addr, rx_, (size_t)n);
    rxPos_ = 0;
    return (uint8_t)rxLen_;
  }
  int available() { return (int)(rxLen_ - rxPos_); }
  int read() { return rxPos_ < rxLen_ ? rx_[rxPos_++] : -1; }
  int peek() { return rxPos_ < rxLen_ ? rx_[rxPos_] : -1; }

 private:
  int sda_ = 21, scl_ = 22, addr_ = 0;
  uint8_t buf_[32];
  size_t n_ = 0;
  uint8_t rx_[32];
  size_t rxLen_ = 0, rxPos_ = 0;
};
extern TwoWire Wire;
