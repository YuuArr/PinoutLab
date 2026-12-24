#include "OneWire.h"

void OneWire::begin(uint8_t pin) {
  mask_ = digitalPinToBitMask(pin);
  uint8_t port = digitalPinToPort(pin);
  mode_ = portModeRegister(port);
  out_ = portOutputRegister(port);
  in_ = portInputRegister(port);
  release();
  reset_search();
}

// Jalur ditarik LOW: output LOW. Dilepas: input tanpa pull-up (pull-up 4.7 kΩ di modul).
void OneWire::low() {
  *out_ &= ~mask_;
  *mode_ |= mask_;
}
void OneWire::release() {
  *mode_ &= ~mask_;
  *out_ &= ~mask_;
}
void OneWire::high() {
  *out_ |= mask_;
  *mode_ |= mask_;
}

uint8_t OneWire::reset() {
  uint8_t retries = 125;
  noInterrupts();
  release();
  interrupts();
  // Tunggu jalur HIGH (maksimal ± 250 µs).
  do {
    if (--retries == 0) return 0;
    delayMicroseconds(2);
  } while (!sense());
  noInterrupts();
  low();
  interrupts();
  delayMicroseconds(480);
  noInterrupts();
  release();
  delayMicroseconds(70);
  uint8_t present = !sense();
  interrupts();
  delayMicroseconds(410);
  return present;
}

void OneWire::write_bit(uint8_t v) {
  noInterrupts();
  low();
  delayMicroseconds(v ? 10 : 65);
  high();
  interrupts();
  delayMicroseconds(v ? 55 : 5);
}

uint8_t OneWire::read_bit() {
  noInterrupts();
  low();
  delayMicroseconds(3);
  release();
  delayMicroseconds(10);
  uint8_t r = sense();
  interrupts();
  delayMicroseconds(53);
  return r;
}

void OneWire::write(uint8_t v, uint8_t power) {
  for (uint8_t bit = 0x01; bit; bit <<= 1) write_bit((bit & v) ? 1 : 0);
  if (!power) {
    noInterrupts();
    release();
    interrupts();
  }
}

void OneWire::write_bytes(const uint8_t* buf, uint16_t count, bool power) {
  for (uint16_t i = 0; i < count; i++) write(buf[i]);
  if (!power) {
    noInterrupts();
    release();
    interrupts();
  }
}

uint8_t OneWire::read() {
  uint8_t r = 0;
  for (uint8_t bit = 0x01; bit; bit <<= 1)
    if (read_bit()) r |= bit;
  return r;
}

void OneWire::read_bytes(uint8_t* buf, uint16_t count) {
  for (uint16_t i = 0; i < count; i++) buf[i] = read();
}

void OneWire::select(const uint8_t rom[8]) {
  write(0x55);
  for (uint8_t i = 0; i < 8; i++) write(rom[i]);
}

void OneWire::skip() { write(0xCC); }

void OneWire::depower() {
  noInterrupts();
  release();
  interrupts();
}

void OneWire::reset_search() {
  lastDiscrepancy_ = 0;
  lastDevice_ = false;
  lastFamilyDiscrepancy_ = 0;
  for (uint8_t i = 0; i < 8; i++) rom_[i] = 0;
}

void OneWire::target_search(uint8_t family_code) {
  rom_[0] = family_code;
  for (uint8_t i = 1; i < 8; i++) rom_[i] = 0;
  lastDiscrepancy_ = 64;
  lastFamilyDiscrepancy_ = 0;
  lastDevice_ = false;
}

// Algoritma pencarian ROM dari Maxim Application Note 187.
bool OneWire::search(uint8_t* newAddr, bool search_mode) {
  uint8_t idBit = 1, lastZero = 0, romByte = 0;
  uint8_t romMask = 1;
  bool found = false;
  if (!lastDevice_) {
    if (!reset()) {
      reset_search();
      return false;
    }
    write(search_mode ? 0xF0 : 0xEC);
    do {
      uint8_t a = read_bit();
      uint8_t b = read_bit();
      if (a && b) break;
      uint8_t dir;
      if (a != b) {
        dir = a;
      } else {
        if (idBit < lastDiscrepancy_) dir = (rom_[romByte] & romMask) > 0;
        else dir = (idBit == lastDiscrepancy_);
        if (dir == 0) {
          lastZero = idBit;
          if (lastZero < 9) lastFamilyDiscrepancy_ = lastZero;
        }
      }
      if (dir) rom_[romByte] |= romMask;
      else rom_[romByte] &= ~romMask;
      write_bit(dir);
      idBit++;
      romMask <<= 1;
      if (romMask == 0) {
        romByte++;
        romMask = 1;
      }
    } while (romByte < 8);
    if (idBit >= 65) {
      lastDiscrepancy_ = lastZero;
      if (lastDiscrepancy_ == 0) lastDevice_ = true;
      found = true;
    }
  }
  if (!found || !rom_[0]) {
    reset_search();
    return false;
  }
  for (uint8_t i = 0; i < 8; i++) newAddr[i] = rom_[i];
  return true;
}

uint8_t OneWire::crc8(const uint8_t* addr, uint8_t len) {
  uint8_t crc = 0;
  while (len--) {
    uint8_t inbyte = *addr++;
    for (uint8_t i = 8; i; i--) {
      uint8_t mix = (crc ^ inbyte) & 0x01;
      crc >>= 1;
      if (mix) crc ^= 0x8C;
      inbyte >>= 1;
    }
  }
  return crc;
}
