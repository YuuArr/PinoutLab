// LCD 16x2/20x4 HD44780 lewat backpack I2C PCF8574. API sama dengan LiquidCrystal_I2C
// (Frank de Brabander, v1.1.2) yang umum dipakai; ditulis ulang untuk Rangkai.
#pragma once
#include <Arduino.h>
#include <Print.h>
#include <Wire.h>

class LiquidCrystal_I2C : public Print {
 public:
  LiquidCrystal_I2C(uint8_t addr, uint8_t cols, uint8_t rows);
  void init();
  void begin(uint8_t cols = 16, uint8_t rows = 2);
  void clear();
  void home();
  void setCursor(uint8_t col, uint8_t row);
  void display();
  void noDisplay();
  void cursor();
  void noCursor();
  void blink();
  void noBlink();
  void scrollDisplayLeft();
  void scrollDisplayRight();
  void leftToRight();
  void rightToLeft();
  void autoscroll();
  void noAutoscroll();
  void backlight();
  void noBacklight();
  void setBacklight(uint8_t on);
  void createChar(uint8_t location, const uint8_t charmap[]);
  void createChar(uint8_t location, const char* charmap);
  void command(uint8_t value);
#ifdef ARDUINO_ARCH_AVR
  virtual size_t write(uint8_t value);
#else
  size_t write(const uint8_t* p, size_t n) override;
#endif
  using Print::write;

 private:
  void send(uint8_t value, uint8_t mode);
  void write4bits(uint8_t value);
  void expanderWrite(uint8_t data);
  uint8_t addr_, cols_, rows_;
  uint8_t displayControl_ = 0, displayMode_ = 0;
  uint8_t backlight_ = 0x08;
};
