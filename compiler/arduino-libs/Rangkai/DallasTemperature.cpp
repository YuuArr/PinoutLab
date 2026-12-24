#include "DallasTemperature.h"

void DallasTemperature::begin() {
  DeviceAddress addr;
  count_ = 0;
  bits_ = 9;
  wire_->reset_search();
  while (wire_->search(addr)) {
    if (validAddress(addr)) {
      uint8_t b = getResolution(addr);
      if (b > bits_) bits_ = b;
      count_++;
    }
  }
}

bool DallasTemperature::getAddress(uint8_t* addr, uint8_t index) {
  uint8_t depth = 0;
  wire_->reset_search();
  while (depth <= index && wire_->search(addr)) {
    if (depth == index && validAddress(addr)) return true;
    depth++;
  }
  return false;
}

bool DallasTemperature::readScratchPad(const uint8_t* addr, uint8_t* pad) {
  if (!wire_->reset()) return false;
  wire_->select(addr);
  wire_->write(0xBE);
  for (uint8_t i = 0; i < 9; i++) pad[i] = wire_->read();
  return wire_->reset() == 1;
}

bool DallasTemperature::isConnected(const uint8_t* addr) {
  uint8_t pad[9];
  bool ok = readScratchPad(addr, pad);
  bool allZero = true;
  for (uint8_t i = 0; i < 9; i++)
    if (pad[i]) allZero = false;
  return ok && !allZero && OneWire::crc8(pad, 8) == pad[8];
}

uint8_t DallasTemperature::getResolution() { return bits_; }

uint8_t DallasTemperature::getResolution(const uint8_t* addr) {
  uint8_t pad[9];
  if (!isConnected(addr)) return 0;
  readScratchPad(addr, pad);
  return 9 + ((pad[4] >> 5) & 3);
}

bool DallasTemperature::setResolution(const uint8_t* addr, uint8_t bits, bool) {
  if (bits < 9) bits = 9;
  if (bits > 12) bits = 12;
  uint8_t pad[9];
  if (!isConnected(addr)) return false;
  readScratchPad(addr, pad);
  wire_->reset();
  wire_->select(addr);
  wire_->write(0x4E);
  wire_->write(pad[2]);
  wire_->write(pad[3]);
  wire_->write(((bits - 9) << 5) | 0x1F);
  wire_->reset();
  return true;
}

void DallasTemperature::setResolution(uint8_t bits) {
  DeviceAddress addr;
  bits_ = bits < 9 ? 9 : bits > 12 ? 12 : bits;
  for (uint8_t i = 0; i < count_; i++)
    if (getAddress(addr, i)) setResolution(addr, bits_);
}

uint16_t DallasTemperature::millisToWaitForConversion(uint8_t bits) {
  switch (bits) {
    case 9: return 94;
    case 10: return 188;
    case 11: return 375;
    default: return 750;
  }
}

bool DallasTemperature::isConversionComplete() { return wire_->read_bit() == 1; }

void DallasTemperature::blockTillConversionComplete(uint8_t bits) {
  if (wait_) delay(millisToWaitForConversion(bits));
}

void DallasTemperature::requestTemperatures() {
  wire_->reset();
  wire_->skip();
  wire_->write(0x44);
  blockTillConversionComplete(bits_);
}

bool DallasTemperature::requestTemperaturesByAddress(const uint8_t* addr) {
  if (!wire_->reset()) return false;
  wire_->select(addr);
  wire_->write(0x44);
  blockTillConversionComplete(getResolution(addr));
  return true;
}

bool DallasTemperature::requestTemperaturesByIndex(uint8_t index) {
  DeviceAddress addr;
  return getAddress(addr, index) && requestTemperaturesByAddress(addr);
}

int16_t DallasTemperature::getTemp(const uint8_t* addr) {
  uint8_t pad[9];
  if (!isConnected(addr)) return DEVICE_DISCONNECTED_RAW;
  readScratchPad(addr, pad);
  return (int16_t)(((uint16_t)pad[1] << 8) | pad[0]) << 3;
}

float DallasTemperature::getTempC(const uint8_t* addr) {
  int16_t raw = getTemp(addr);
  if (raw == DEVICE_DISCONNECTED_RAW) return DEVICE_DISCONNECTED_C;
  return (float)raw * 0.0078125f;
}

float DallasTemperature::getTempCByIndex(uint8_t index) {
  DeviceAddress addr;
  if (!getAddress(addr, index)) return DEVICE_DISCONNECTED_C;
  return getTempC(addr);
}
