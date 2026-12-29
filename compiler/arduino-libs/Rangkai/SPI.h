// SPI versi Rangkai untuk AVR (Uno/ATmega328P): API sama dengan pustaka SPI bawaan Arduino AVR,
// lewat register SPCR/SPSR/SPDR asli. Pin: SCK D13 (PB5), MISO D12 (PB4), MOSI D11 (PB3), SS D10 (PB2).
#pragma once
#include <Arduino.h>

#ifndef LSBFIRST
#define LSBFIRST 0
#endif
#ifndef MSBFIRST
#define MSBFIRST 1
#endif

#define SPI_MODE0 0x00
#define SPI_MODE1 0x04
#define SPI_MODE2 0x08
#define SPI_MODE3 0x0C

#define SPI_CLOCK_DIV4 0x00
#define SPI_CLOCK_DIV16 0x01
#define SPI_CLOCK_DIV64 0x02
#define SPI_CLOCK_DIV128 0x03
#define SPI_CLOCK_DIV2 0x04
#define SPI_CLOCK_DIV8 0x05
#define SPI_CLOCK_DIV32 0x06

class SPISettings {
 public:
  SPISettings(uint32_t clock = 4000000, uint8_t bitOrder = MSBFIRST, uint8_t dataMode = SPI_MODE0) {
    // Sama dengan pustaka SPI AVR: pembagi terkecil yang tidak melebihi clock yang diminta.
    uint8_t clockDiv;
    if (clock >= F_CPU / 2) clockDiv = 0;
    else if (clock >= F_CPU / 4) clockDiv = 1;
    else if (clock >= F_CPU / 8) clockDiv = 2;
    else if (clock >= F_CPU / 16) clockDiv = 3;
    else if (clock >= F_CPU / 32) clockDiv = 4;
    else if (clock >= F_CPU / 64) clockDiv = 5;
    else clockDiv = 7;
    clockDiv ^= 0x1;
    spcr = _BV(SPE) | _BV(MSTR) | (bitOrder == LSBFIRST ? _BV(DORD) : 0) | (dataMode & 0x0C) | ((clockDiv >> 1) & 0x03);
    spsr = clockDiv & 0x01;
  }
  uint8_t spcr;
  uint8_t spsr;
};

class SPIClass {
 public:
  static void begin() {
    // SS jadi keluaran HIGH dulu supaya AVR tetap master.
    digitalWrite(SS, HIGH);
    pinMode(SS, OUTPUT);
    SPCR |= _BV(MSTR) | _BV(SPE);
    pinMode(SCK, OUTPUT);
    pinMode(MOSI, OUTPUT);
  }
  static void end() { SPCR &= ~_BV(SPE); }
  static void beginTransaction(SPISettings s) {
    SPCR = s.spcr;
    SPSR = s.spsr;
  }
  static void endTransaction() {}
  static uint8_t transfer(uint8_t data) {
    SPDR = data;
    while (!(SPSR & _BV(SPIF))) {
    }
    return SPDR;
  }
  static uint16_t transfer16(uint16_t data) {
    uint8_t hi = transfer(data >> 8);
    return (uint16_t)(hi << 8) | transfer(data & 0xFF);
  }
  static void transfer(void* buf, size_t count) {
    uint8_t* p = (uint8_t*)buf;
    for (size_t i = 0; i < count; i++) p[i] = transfer(p[i]);
  }
  static void setBitOrder(uint8_t order) {
    if (order == LSBFIRST) SPCR |= _BV(DORD);
    else SPCR &= ~_BV(DORD);
  }
  static void setDataMode(uint8_t mode) { SPCR = (SPCR & ~0x0C) | (mode & 0x0C); }
  static void setClockDivider(uint8_t div) {
    SPCR = (SPCR & ~0x03) | (div & 0x03);
    SPSR = (SPSR & ~0x01) | ((div >> 2) & 0x01);
  }
};
extern SPIClass SPI;
