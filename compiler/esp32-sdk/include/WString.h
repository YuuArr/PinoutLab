#pragma once
#include <stdlib.h>
#include <string.h>
#include <stdio.h>

class String {
 public:
  String() { set("", 0); }
  String(const char* s) { set(s ? s : "", s ? strlen(s) : 0); }
  String(const String& o) { set(o.buf_, o.len_); }
  String(char c) { char t[2] = {c, 0}; set(t, 1); }
  String(int v, unsigned char base = 10) { fromLong(v, base); }
  String(unsigned int v, unsigned char base = 10) { fromULong(v, base); }
  String(long v, unsigned char base = 10) { fromLong(v, base); }
  String(unsigned long v, unsigned char base = 10) { fromULong(v, base); }
  String(float v, unsigned int decimals = 2) { fromDouble(v, decimals); }
  String(double v, unsigned int decimals = 2) { fromDouble(v, decimals); }
  ~String() { free(buf_); }

  String& operator=(const String& o) { if (this != &o) { free(buf_); set(o.buf_, o.len_); } return *this; }
  String& operator=(const char* s) { String t(s); return *this = t; }

  unsigned int length() const { return len_; }
  const char* c_str() const { return buf_; }
  char charAt(unsigned int i) const { return i < len_ ? buf_[i] : 0; }
  char operator[](unsigned int i) const { return charAt(i); }
  void setCharAt(unsigned int i, char c) { if (i < len_) buf_[i] = c; }

  String& concat(const String& o) { append(o.buf_, o.len_); return *this; }
  String& operator+=(const String& o) { return concat(o); }
  String& operator+=(const char* s) { return concat(String(s)); }
  String& operator+=(char c) { return concat(String(c)); }
  String& operator+=(int v) { return concat(String(v)); }
  String& operator+=(long v) { return concat(String(v)); }
  String& operator+=(unsigned long v) { return concat(String(v)); }
  String& operator+=(double v) { return concat(String(v)); }

  bool equals(const String& o) const { return len_ == o.len_ && memcmp(buf_, o.buf_, len_) == 0; }
  bool equalsIgnoreCase(const String& o) const;
  bool operator==(const String& o) const { return equals(o); }
  bool operator==(const char* s) const { return equals(String(s)); }
  bool operator!=(const String& o) const { return !equals(o); }
  bool operator!=(const char* s) const { return !equals(String(s)); }
  bool operator<(const String& o) const { return strcmp(buf_, o.buf_) < 0; }
  bool startsWith(const String& p) const { return p.len_ <= len_ && memcmp(buf_, p.buf_, p.len_) == 0; }
  bool endsWith(const String& p) const { return p.len_ <= len_ && memcmp(buf_ + len_ - p.len_, p.buf_, p.len_) == 0; }

  int indexOf(char c, unsigned int from = 0) const;
  int indexOf(const String& s, unsigned int from = 0) const;
  int lastIndexOf(char c) const;
  String substring(unsigned int from) const { return substring(from, len_); }
  String substring(unsigned int from, unsigned int to) const;
  void trim();
  void toUpperCase();
  void toLowerCase();
  void replace(const String& from, const String& to);
  void remove(unsigned int index, unsigned int count = (unsigned int)-1);
  long toInt() const { return atol(buf_); }
  float toFloat() const { return (float)atof(buf_); }
  double toDouble() const { return atof(buf_); }
  bool isEmpty() const { return len_ == 0; }

 private:
  char* buf_ = nullptr;
  unsigned int len_ = 0;
  void set(const char* s, unsigned int n);
  void append(const char* s, unsigned int n);
  void fromLong(long v, unsigned char base);
  void fromULong(unsigned long v, unsigned char base);
  void fromDouble(double v, unsigned int decimals);
};

inline String operator+(const String& a, const String& b) { String r(a); r += b; return r; }
inline String operator+(const String& a, const char* b) { String r(a); r += b; return r; }
inline String operator+(const char* a, const String& b) { String r(a); r += b; return r; }
inline String operator+(const String& a, char b) { String r(a); r += b; return r; }
inline String operator+(const String& a, int b) { String r(a); r += String(b); return r; }
inline String operator+(const String& a, long b) { String r(a); r += String(b); return r; }
inline String operator+(const String& a, unsigned long b) { String r(a); r += String(b); return r; }
inline String operator+(const String& a, unsigned int b) { String r(a); r += String(b); return r; }
inline String operator+(const String& a, float b) { String r(a); r += String(b); return r; }
inline String operator+(const String& a, double b) { String r(a); r += String(b); return r; }
