// Bluetooth Classic SPP tiruan: data datang dari HP virtual di simulator.
#pragma once
#include "Arduino.h"

class BluetoothSerial : public Stream {
 public:
  bool begin(const String& name = "ESP32", bool isMaster = false) { (void)isMaster; rk_bt_begin(name.c_str(), name.length()); return true; }
  void end() {}
  bool hasClient() { return true; }
  bool connected(int timeout = 0) { (void)timeout; return true; }
  using Print::write;
  size_t write(const uint8_t* p, size_t n) override { rk_bt_write((const char*)p, n); return n; }
  int available() override { return rk_bt_avail(); }
  int read() override { return rk_bt_read(); }
};
