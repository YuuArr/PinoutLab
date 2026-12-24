#include "RTClib.h"
#include <stdio.h>

static const uint8_t daysInMonth[] = {31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30};

static uint16_t date2days(uint16_t y, uint8_t m, uint8_t d) {
  if (y >= 2000U) y -= 2000U;
  uint16_t days = d;
  for (uint8_t i = 1; i < m; ++i) days += daysInMonth[i - 1];
  if (m > 2 && y % 4 == 0) ++days;
  return days + 365 * y + (y + 3) / 4 - 1;
}

static uint32_t time2ulong(uint16_t days, uint8_t h, uint8_t m, uint8_t s) { return ((days * 24UL + h) * 60 + m) * 60 + s; }
static uint8_t conv2d(const char* p) { return (uint8_t)(((*p >= '0' && *p <= '9') ? *p - '0' : 0) * 10 + p[1] - '0'); }
static uint8_t bcd2bin(uint8_t v) { return v - 6 * (v >> 4); }
static uint8_t bin2bcd(uint8_t v) { return v + 6 * (v / 10); }

DateTime::DateTime(uint32_t t) {
  t -= SECONDS_FROM_1970_TO_2000;
  ss = t % 60;
  t /= 60;
  mm = t % 60;
  t /= 60;
  hh = t % 24;
  uint16_t days = t / 24;
  uint8_t leap;
  for (yOff = 0;; ++yOff) {
    leap = yOff % 4 == 0;
    if (days < 365U + leap) break;
    days -= 365 + leap;
  }
  for (m = 1; m < 12; ++m) {
    uint8_t dim = daysInMonth[m - 1];
    if (leap && m == 2) ++dim;
    if (days < dim) break;
    days -= dim;
  }
  d = days + 1;
}

DateTime::DateTime(uint16_t year, uint8_t month, uint8_t day, uint8_t hour, uint8_t min, uint8_t sec) {
  if (year >= 2000U) year -= 2000U;
  yOff = year;
  m = month;
  d = day;
  hh = hour;
  mm = min;
  ss = sec;
}

DateTime::DateTime(const DateTime& c) : yOff(c.yOff), m(c.m), d(c.d), hh(c.hh), mm(c.mm), ss(c.ss) {}

DateTime::DateTime(const char* date, const char* time) {
  // date: "Dec 24 2026", time: "12:34:56" (format __DATE__ dan __TIME__).
  yOff = conv2d(date + 9);
  switch (date[0]) {
    case 'J': m = (date[1] == 'a') ? 1 : ((date[2] == 'n') ? 6 : 7); break;
    case 'F': m = 2; break;
    case 'A': m = date[2] == 'r' ? 4 : 8; break;
    case 'M': m = date[2] == 'r' ? 3 : 5; break;
    case 'S': m = 9; break;
    case 'O': m = 10; break;
    case 'N': m = 11; break;
    case 'D': m = 12; break;
    default: m = 1;
  }
  d = conv2d(date + 4);
  hh = conv2d(time);
  mm = conv2d(time + 3);
  ss = conv2d(time + 6);
}

DateTime::DateTime(const __FlashStringHelper* date, const __FlashStringHelper* time) {
  char buffD[12], buffT[9];
  memcpy_P(buffD, (const char*)date, 11);
  buffD[11] = 0;
  memcpy_P(buffT, (const char*)time, 8);
  buffT[8] = 0;
  *this = DateTime(buffD, buffT);
}

bool DateTime::isValid() const {
  if (yOff >= 100) return false;
  DateTime other(unixtime());
  return yOff == other.yOff && m == other.m && d == other.d && hh == other.hh && mm == other.mm && ss == other.ss;
}

char* DateTime::toString(char* buffer) const {
  uint8_t apTag = (strstr(buffer, "ap") != nullptr) || (strstr(buffer, "AP") != nullptr);
  uint8_t hourReformatted = 0, isPM = false;
  if (apTag) {
    isPM = hh >= 12;
    hourReformatted = hh == 0 ? 12 : (hh > 12 ? hh - 12 : hh);
  }
  static const char* const months = "JanFebMarAprMayJunJulAugSepOctNovDec";
  static const char* const days = "SunMonTueWedThuFriSat";
  for (size_t i = 0; buffer[i]; i++) {
    char* b = buffer + i;
    if (b[0] == 'h' && b[1] == 'h') {
      uint8_t h = apTag ? hourReformatted : hh;
      b[0] = '0' + h / 10;
      b[1] = '0' + h % 10;
    } else if (b[0] == 'm' && b[1] == 'm') {
      b[0] = '0' + mm / 10;
      b[1] = '0' + mm % 10;
    } else if (b[0] == 's' && b[1] == 's') {
      b[0] = '0' + ss / 10;
      b[1] = '0' + ss % 10;
    } else if (b[0] == 'D' && b[1] == 'D' && b[2] == 'D') {
      for (uint8_t k = 0; k < 3; k++) b[k] = days[dayOfTheWeek() * 3 + k];
    } else if (b[0] == 'D' && b[1] == 'D') {
      b[0] = '0' + d / 10;
      b[1] = '0' + d % 10;
    } else if (b[0] == 'M' && b[1] == 'M' && b[2] == 'M') {
      for (uint8_t k = 0; k < 3; k++) b[k] = months[(m - 1) * 3 + k];
    } else if (b[0] == 'M' && b[1] == 'M') {
      b[0] = '0' + m / 10;
      b[1] = '0' + m % 10;
    } else if (b[0] == 'Y' && b[1] == 'Y' && b[2] == 'Y' && b[3] == 'Y') {
      b[0] = '2';
      b[1] = '0';
      b[2] = '0' + (yOff / 10) % 10;
      b[3] = '0' + yOff % 10;
    } else if (b[0] == 'Y' && b[1] == 'Y') {
      b[0] = '0' + (yOff / 10) % 10;
      b[1] = '0' + yOff % 10;
    } else if (b[0] == 'A' && b[1] == 'P') {
      b[0] = isPM ? 'P' : 'A';
    } else if (b[0] == 'a' && b[1] == 'p') {
      b[0] = isPM ? 'p' : 'a';
    }
  }
  return buffer;
}

uint8_t DateTime::dayOfTheWeek() const { return (date2days(yOff, m, d) + 6) % 7; }

uint32_t DateTime::secondstime() const { return time2ulong(date2days(yOff, m, d), hh, mm, ss); }

uint32_t DateTime::unixtime() const { return secondstime() + SECONDS_FROM_1970_TO_2000; }

String DateTime::timestamp() const {
  char buf[20];
  snprintf(buf, sizeof buf, "%u-%02d-%02dT%02d:%02d:%02d", 2000U + yOff, m, d, hh, mm, ss);
  return String(buf);
}

DateTime DateTime::operator+(const TimeSpan& span) const { return DateTime(unixtime() + span.totalseconds()); }
DateTime DateTime::operator-(const TimeSpan& span) const { return DateTime(unixtime() - span.totalseconds()); }
TimeSpan DateTime::operator-(const DateTime& right) const { return TimeSpan((int32_t)(unixtime() - right.unixtime())); }
bool DateTime::operator<(const DateTime& r) const { return unixtime() < r.unixtime(); }
bool DateTime::operator==(const DateTime& r) const { return unixtime() == r.unixtime(); }

uint8_t RTC_DS3231::readRegister(uint8_t reg) {
  wire->beginTransmission(DS3231_ADDRESS);
  wire->write(reg);
  wire->endTransmission();
  wire->requestFrom((uint8_t)DS3231_ADDRESS, (uint8_t)1);
  return wire->read();
}

void RTC_DS3231::writeRegister(uint8_t reg, uint8_t val) {
  wire->beginTransmission(DS3231_ADDRESS);
  wire->write(reg);
  wire->write(val);
  wire->endTransmission();
}

bool RTC_DS3231::begin(TwoWire* w) {
  wire = w;
  wire->begin();
  wire->beginTransmission(DS3231_ADDRESS);
  return wire->endTransmission() == 0;
}

bool RTC_DS3231::lostPower() { return readRegister(0x0F) >> 7; }

void RTC_DS3231::adjust(const DateTime& dt) {
  uint8_t dow = dt.dayOfTheWeek();
  wire->beginTransmission(DS3231_ADDRESS);
  wire->write((uint8_t)0x00);
  wire->write(bin2bcd(dt.second()));
  wire->write(bin2bcd(dt.minute()));
  wire->write(bin2bcd(dt.hour()));
  wire->write(bin2bcd(dow == 0 ? 7 : dow));
  wire->write(bin2bcd(dt.day()));
  wire->write(bin2bcd(dt.month()));
  wire->write(bin2bcd(dt.year() - 2000U));
  wire->endTransmission();
  writeRegister(0x0F, readRegister(0x0F) & ~0x80);
}

DateTime RTC_DS3231::now() {
  wire->beginTransmission(DS3231_ADDRESS);
  wire->write((uint8_t)0x00);
  wire->endTransmission();
  wire->requestFrom((uint8_t)DS3231_ADDRESS, (uint8_t)7);
  uint8_t ss = bcd2bin(wire->read() & 0x7F);
  uint8_t mm = bcd2bin(wire->read());
  uint8_t hh = bcd2bin(wire->read());
  wire->read();
  uint8_t d = bcd2bin(wire->read());
  uint8_t m = bcd2bin(wire->read() & 0x7F);
  uint16_t y = bcd2bin(wire->read()) + 2000U;
  return DateTime(y, m, d, hh, mm, ss);
}

float RTC_DS3231::getTemperature() {
  wire->beginTransmission(DS3231_ADDRESS);
  wire->write((uint8_t)0x11);
  wire->endTransmission();
  wire->requestFrom((uint8_t)DS3231_ADDRESS, (uint8_t)2);
  int8_t msb = (int8_t)wire->read();
  uint8_t lsb = wire->read();
  return (float)msb + (lsb >> 6) * 0.25f;
}
