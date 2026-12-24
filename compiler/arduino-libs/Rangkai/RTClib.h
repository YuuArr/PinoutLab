// RTClib versi Rangkai: API sama dengan RTClib 2.1 (Adafruit) untuk DS3231 (DateTime, TimeSpan, RTC_DS3231).
#pragma once
#include <Arduino.h>
#include <Wire.h>

#define SECONDS_PER_DAY 86400L
#define SECONDS_FROM_1970_TO_2000 946684800
#define DS3231_ADDRESS 0x68

class TimeSpan;

class DateTime {
 public:
  DateTime(uint32_t t = SECONDS_FROM_1970_TO_2000);
  DateTime(uint16_t year, uint8_t month, uint8_t day, uint8_t hour = 0, uint8_t min = 0, uint8_t sec = 0);
  DateTime(const DateTime& copy);
  DateTime(const char* date, const char* time);
  DateTime(const __FlashStringHelper* date, const __FlashStringHelper* time);
  DateTime& operator=(const DateTime&) = default;
  bool isValid() const;
  char* toString(char* buffer) const;
  uint16_t year() const { return 2000U + yOff; }
  uint8_t month() const { return m; }
  uint8_t day() const { return d; }
  uint8_t hour() const { return hh; }
  uint8_t twelveHour() const { return hh == 0 || hh == 12 ? 12 : hh % 12; }
  uint8_t isPM() const { return hh >= 12; }
  uint8_t minute() const { return mm; }
  uint8_t second() const { return ss; }
  /** 0 = Minggu … 6 = Sabtu. */
  uint8_t dayOfTheWeek() const;
  uint32_t secondstime() const;
  uint32_t unixtime() const;
  String timestamp() const;
  DateTime operator+(const TimeSpan& span) const;
  DateTime operator-(const TimeSpan& span) const;
  TimeSpan operator-(const DateTime& right) const;
  bool operator<(const DateTime& right) const;
  bool operator>(const DateTime& right) const { return right < *this; }
  bool operator<=(const DateTime& right) const { return !(*this > right); }
  bool operator>=(const DateTime& right) const { return !(*this < right); }
  bool operator==(const DateTime& right) const;
  bool operator!=(const DateTime& right) const { return !(*this == right); }

 protected:
  uint8_t yOff, m, d, hh, mm, ss;
};

class TimeSpan {
 public:
  TimeSpan(int32_t seconds = 0) : _seconds(seconds) {}
  TimeSpan(int16_t days, int8_t hours, int8_t minutes, int8_t seconds)
      : _seconds((int32_t)days * 86400L + (int32_t)hours * 3600 + (int32_t)minutes * 60 + seconds) {}
  int16_t days() const { return _seconds / 86400L; }
  int8_t hours() const { return _seconds / 3600 % 24; }
  int8_t minutes() const { return _seconds / 60 % 60; }
  int8_t seconds() const { return _seconds % 60; }
  int32_t totalseconds() const { return _seconds; }
  TimeSpan operator+(const TimeSpan& right) const { return TimeSpan(_seconds + right._seconds); }
  TimeSpan operator-(const TimeSpan& right) const { return TimeSpan(_seconds - right._seconds); }

 protected:
  int32_t _seconds;
};

class RTC_DS3231 {
 public:
  bool begin(TwoWire* wireInstance = &Wire);
  void adjust(const DateTime& dt);
  bool lostPower();
  DateTime now();
  float getTemperature();

 private:
  uint8_t readRegister(uint8_t reg);
  void writeRegister(uint8_t reg, uint8_t val);
  TwoWire* wire = &Wire;
};
