// SPI ESP32 (VSPI: SCK GPIO18, MISO GPIO19, MOSI GPIO23, SS GPIO5) untuk simulator Rangkai.
// Byte dikirim ke komponen virtual lewat host; chip select tetap digitalWrite biasa seperti di board asli.
#pragma once
#include <Arduino.h>
#include "rk_host.h"

#define SPI_MODE0 0
#define SPI_MODE1 1
#define SPI_MODE2 2
#define SPI_MODE3 3
#ifndef LSBFIRST
#define LSBFIRST 0
#endif
#ifndef MSBFIRST
#define MSBFIRST 1
#endif
#ifndef SS
#define SS 5
#endif

class SPISettings {
 public:
  SPISettings(uint32_t clock = 1000000, uint8_t bitOrder = MSBFIRST, uint8_t dataMode = SPI_MODE0) : clock_(clock), order_(bitOrder), mode_(dataMode) {}
  uint32_t clock_;
  uint8_t order_;
  uint8_t mode_;
};

class SPIClass {
 public:
  void begin(int8_t sck = 18, int8_t miso = 19, int8_t mosi = 23, int8_t ss = -1) {
    sck_ = sck;
    miso_ = miso;
    mosi_ = mosi;
    (void)ss;
  }
  void end() {}
  void beginTransaction(SPISettings) {}
  void endTransaction() {}
  void setFrequency(uint32_t) {}
  void setDataMode(uint8_t) {}
  void setBitOrder(uint8_t) {}
  uint8_t transfer(uint8_t data) { return (uint8_t)rk_spi_transfer(sck_, mosi_, miso_, data); }
  uint16_t transfer16(uint16_t data) {
    uint8_t hi = transfer(data >> 8);
    return (uint16_t)(hi << 8) | transfer(data & 0xFF);
  }
  void transfer(void* buf, size_t count) {
    uint8_t* p = (uint8_t*)buf;
    for (size_t i = 0; i < count; i++) p[i] = transfer(p[i]);
  }

 private:
  int sck_ = 18;
  int miso_ = 19;
  int mosi_ = 23;
};
inline SPIClass SPI;
