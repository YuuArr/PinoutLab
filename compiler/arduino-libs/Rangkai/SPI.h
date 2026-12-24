// SPI versi Rangkai: hanya supaya contoh OLED I2C yang menulis #include <SPI.h> tetap terkompilasi.
// Komponen SPI belum ada di simulator; transfer() selalu membaca 0xFF.
#pragma once
#include <Arduino.h>

class SPIClass {
 public:
  void begin() {}
  void end() {}
  uint8_t transfer(uint8_t) { return 0xFF; }
};
static SPIClass SPI;
