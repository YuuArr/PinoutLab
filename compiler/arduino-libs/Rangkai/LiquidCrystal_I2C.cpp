#include "LiquidCrystal_I2C.h"

// Bit PCF8574 → pin LCD.
static const uint8_t RS = 0x01;
static const uint8_t EN = 0x04;
static const uint8_t BACKLIGHT = 0x08;

// Perintah HD44780.
static const uint8_t CLEAR = 0x01;
static const uint8_t HOME = 0x02;
static const uint8_t ENTRY_MODE = 0x04;
static const uint8_t DISPLAY_CONTROL = 0x08;
static const uint8_t SHIFT = 0x10;
static const uint8_t FUNCTION_SET = 0x20;
static const uint8_t SET_CGRAM = 0x40;
static const uint8_t SET_DDRAM = 0x80;
static const uint8_t ENTRY_LEFT = 0x02;
static const uint8_t ENTRY_SHIFT = 0x01;
static const uint8_t DISPLAY_ON = 0x04;
static const uint8_t CURSOR_ON = 0x02;
static const uint8_t BLINK_ON = 0x01;
static const uint8_t MOVE_DISPLAY = 0x08;
static const uint8_t MOVE_RIGHT = 0x04;
static const uint8_t TWO_LINES = 0x08;

LiquidCrystal_I2C::LiquidCrystal_I2C(uint8_t addr, uint8_t cols, uint8_t rows) : addr_(addr), cols_(cols), rows_(rows) {}

void LiquidCrystal_I2C::init() {
  Wire.begin();
  begin(cols_, rows_);
}

void LiquidCrystal_I2C::begin(uint8_t cols, uint8_t rows) {
  cols_ = cols;
  rows_ = rows;
  delay(50);
  expanderWrite(backlight_);
  delay(1000);
  // Urutan masuk mode 4 bit dari datasheet HD44780 (gambar 24).
  write4bits(0x03 << 4);
  delayMicroseconds(4500);
  write4bits(0x03 << 4);
  delayMicroseconds(4500);
  write4bits(0x03 << 4);
  delayMicroseconds(150);
  write4bits(0x02 << 4);
  command(FUNCTION_SET | (rows > 1 ? TWO_LINES : 0));
  displayControl_ = DISPLAY_ON;
  display();
  clear();
  displayMode_ = ENTRY_LEFT;
  command(ENTRY_MODE | displayMode_);
  home();
}

void LiquidCrystal_I2C::clear() {
  command(CLEAR);
  delayMicroseconds(2000);
}

void LiquidCrystal_I2C::home() {
  command(HOME);
  delayMicroseconds(2000);
}

void LiquidCrystal_I2C::setCursor(uint8_t col, uint8_t row) {
  static const uint8_t offsets[] = {0x00, 0x40, 0x14, 0x54};
  if (row >= rows_) row = rows_ - 1;
  command(SET_DDRAM | (col + offsets[row & 3]));
}

void LiquidCrystal_I2C::noDisplay() { displayControl_ &= ~DISPLAY_ON; command(DISPLAY_CONTROL | displayControl_); }
void LiquidCrystal_I2C::display() { displayControl_ |= DISPLAY_ON; command(DISPLAY_CONTROL | displayControl_); }
void LiquidCrystal_I2C::noCursor() { displayControl_ &= ~CURSOR_ON; command(DISPLAY_CONTROL | displayControl_); }
void LiquidCrystal_I2C::cursor() { displayControl_ |= CURSOR_ON; command(DISPLAY_CONTROL | displayControl_); }
void LiquidCrystal_I2C::noBlink() { displayControl_ &= ~BLINK_ON; command(DISPLAY_CONTROL | displayControl_); }
void LiquidCrystal_I2C::blink() { displayControl_ |= BLINK_ON; command(DISPLAY_CONTROL | displayControl_); }
void LiquidCrystal_I2C::scrollDisplayLeft() { command(SHIFT | MOVE_DISPLAY); }
void LiquidCrystal_I2C::scrollDisplayRight() { command(SHIFT | MOVE_DISPLAY | MOVE_RIGHT); }
void LiquidCrystal_I2C::leftToRight() { displayMode_ |= ENTRY_LEFT; command(ENTRY_MODE | displayMode_); }
void LiquidCrystal_I2C::rightToLeft() { displayMode_ &= ~ENTRY_LEFT; command(ENTRY_MODE | displayMode_); }
void LiquidCrystal_I2C::autoscroll() { displayMode_ |= ENTRY_SHIFT; command(ENTRY_MODE | displayMode_); }
void LiquidCrystal_I2C::noAutoscroll() { displayMode_ &= ~ENTRY_SHIFT; command(ENTRY_MODE | displayMode_); }
void LiquidCrystal_I2C::noBacklight() { backlight_ = 0; expanderWrite(0); }
void LiquidCrystal_I2C::backlight() { backlight_ = BACKLIGHT; expanderWrite(0); }
void LiquidCrystal_I2C::setBacklight(uint8_t on) { if (on) backlight(); else noBacklight(); }

void LiquidCrystal_I2C::createChar(uint8_t location, const uint8_t charmap[]) {
  command(SET_CGRAM | ((location & 0x7) << 3));
  for (int i = 0; i < 8; i++) send(charmap[i], RS);
}

void LiquidCrystal_I2C::createChar(uint8_t location, const char* charmap) {
  createChar(location, (const uint8_t*)charmap);
}

void LiquidCrystal_I2C::command(uint8_t value) { send(value, 0); }

#ifdef ARDUINO_ARCH_AVR
size_t LiquidCrystal_I2C::write(uint8_t value) {
  send(value, RS);
  return 1;
}
#else
size_t LiquidCrystal_I2C::write(const uint8_t* p, size_t n) {
  for (size_t i = 0; i < n; i++) send(p[i], RS);
  return n;
}
#endif

void LiquidCrystal_I2C::send(uint8_t value, uint8_t mode) {
  write4bits((value & 0xF0) | mode);
  write4bits(((value << 4) & 0xF0) | mode);
}

void LiquidCrystal_I2C::write4bits(uint8_t value) {
  expanderWrite(value);
  // Pulsa E: data dikunci LCD saat E turun.
  expanderWrite(value | EN);
  delayMicroseconds(1);
  expanderWrite(value & ~EN);
  delayMicroseconds(50);
}

void LiquidCrystal_I2C::expanderWrite(uint8_t data) {
  Wire.beginTransmission(addr_);
  Wire.write((uint8_t)(data | backlight_));
  Wire.endTransmission();
}
