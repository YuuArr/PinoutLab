// Preferences (memori tetap ESP32 di NVS flash). Isinya disimpan simulator di antara run.
#pragma once
#include "Arduino.h"

class Preferences {
 public:
  bool begin(const char* name, bool readOnly = false, const char* partition_label = nullptr);
  void end();
  bool clear();
  bool remove(const char* key);
  bool isKey(const char* key);
  size_t freeEntries();

  size_t putChar(const char* key, int8_t value) { return putNum(key, 0, value, 1); }
  size_t putUChar(const char* key, uint8_t value) { return putNum(key, 1, value, 1); }
  size_t putShort(const char* key, int16_t value) { return putNum(key, 0, value, 2); }
  size_t putUShort(const char* key, uint16_t value) { return putNum(key, 1, value, 2); }
  size_t putInt(const char* key, int32_t value) { return putNum(key, 0, value, 4); }
  size_t putUInt(const char* key, uint32_t value) { return putNum(key, 1, value, 4); }
  size_t putLong(const char* key, int32_t value) { return putNum(key, 0, value, 4); }
  size_t putULong(const char* key, uint32_t value) { return putNum(key, 1, value, 4); }
  size_t putLong64(const char* key, int64_t value) { return putNum(key, 0, (double)value, 8); }
  size_t putULong64(const char* key, uint64_t value) { return putNum(key, 1, (double)value, 8); }
  size_t putFloat(const char* key, float value) { return putNum(key, 2, value, 4); }
  size_t putDouble(const char* key, double value) { return putNum(key, 2, value, 8); }
  size_t putBool(const char* key, bool value) { return putNum(key, 3, value ? 1 : 0, 1); }
  size_t putString(const char* key, const char* value);
  size_t putString(const char* key, const String& value) { return putString(key, value.c_str()); }

  int8_t getChar(const char* key, int8_t def = 0) { return (int8_t)getNum(key, 0, def); }
  uint8_t getUChar(const char* key, uint8_t def = 0) { return (uint8_t)getNum(key, 1, def); }
  int16_t getShort(const char* key, int16_t def = 0) { return (int16_t)getNum(key, 0, def); }
  uint16_t getUShort(const char* key, uint16_t def = 0) { return (uint16_t)getNum(key, 1, def); }
  int32_t getInt(const char* key, int32_t def = 0) { return (int32_t)getNum(key, 0, def); }
  uint32_t getUInt(const char* key, uint32_t def = 0) { return (uint32_t)getNum(key, 1, def); }
  int32_t getLong(const char* key, int32_t def = 0) { return (int32_t)getNum(key, 0, def); }
  uint32_t getULong(const char* key, uint32_t def = 0) { return (uint32_t)getNum(key, 1, def); }
  int64_t getLong64(const char* key, int64_t def = 0) { return (int64_t)getNum(key, 0, (double)def); }
  uint64_t getULong64(const char* key, uint64_t def = 0) { return (uint64_t)getNum(key, 1, (double)def); }
  float getFloat(const char* key, float def = NAN) { return (float)getNum(key, 2, def); }
  double getDouble(const char* key, double def = NAN) { return getNum(key, 2, def); }
  bool getBool(const char* key, bool def = false) { return getNum(key, 3, def ? 1 : 0) != 0; }
  String getString(const char* key, String def = String());
  size_t getString(const char* key, char* value, size_t maxLen);

 private:
  size_t putNum(const char* key, int type, double value, int bytes);
  double getNum(const char* key, int type, double def);
  int handle_ = -1;
};
