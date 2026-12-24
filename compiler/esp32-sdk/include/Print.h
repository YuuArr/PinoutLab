#pragma once
#include <stdarg.h>
#include <stdint.h>
#include "WString.h"

#define DEC 10
#define HEX 16
#define OCT 8
#define BIN 2

class Print {
 public:
  virtual ~Print() {}
  virtual size_t write(const uint8_t* p, size_t n) = 0;
  size_t write(uint8_t c) { return write(&c, 1); }
  size_t write(const char* s) { return write((const uint8_t*)s, strlen(s)); }

  size_t print(const String& s) { return write((const uint8_t*)s.c_str(), s.length()); }
  size_t print(const char* s) { return write(s); }
  size_t print(const class __FlashStringHelper* s) { return write(reinterpret_cast<const char*>(s)); }
  size_t print(char c) { return write((uint8_t)c); }
  size_t print(int v, int base = DEC) { return print(String((long)v, (unsigned char)base)); }
  size_t print(unsigned int v, int base = DEC) { return print(String((unsigned long)v, (unsigned char)base)); }
  size_t print(long v, int base = DEC) { return print(String(v, (unsigned char)base)); }
  size_t print(unsigned long v, int base = DEC) { return print(String(v, (unsigned char)base)); }
  size_t print(long long v, int base = DEC) { return print(String((long)v, (unsigned char)base)); }
  size_t print(double v, int decimals = 2) { return print(String(v, (unsigned int)decimals)); }
  size_t print(bool v) { return print((int)v); }

  size_t println() { return write("\r\n"); }
  template <typename T> size_t println(const T& v) { size_t n = print(v); return n + println(); }
  template <typename T> size_t println(const T& v, int f) { size_t n = print(v, f); return n + println(); }

  size_t printf(const char* fmt, ...) __attribute__((format(printf, 2, 3)));
};

class Stream : public Print {
 public:
  virtual int available() = 0;
  virtual int read() = 0;
  virtual int peek() { return -1; }
  String readString();
  String readStringUntil(char end);
  long parseInt();
  void setTimeout(unsigned long) {}
  void flush() {}
};
