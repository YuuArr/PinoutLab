#include "Adafruit_SSD1306.h"
#include <stdlib.h>
#include <string.h>

/** Batas byte per transaksi Wire (penyangga Wire 32 byte termasuk byte kontrol). */
static const uint8_t WIRE_CHUNK = 31;

Adafruit_SSD1306::Adafruit_SSD1306(uint8_t w, uint8_t h, TwoWire* twi, int8_t, uint32_t, uint32_t) : Adafruit_GFX(w, h), wire(twi) {}

Adafruit_SSD1306::~Adafruit_SSD1306() {
  if (buffer) free(buffer);
}

void Adafruit_SSD1306::ssd1306_command(uint8_t c) {
  wire->beginTransmission(i2caddr);
  wire->write((uint8_t)0x00);
  wire->write(c);
  wire->endTransmission();
}

void Adafruit_SSD1306::commandList(const uint8_t* c, uint8_t n) {
  wire->beginTransmission(i2caddr);
  wire->write((uint8_t)0x00);
  uint8_t sent = 1;
  while (n--) {
    if (sent >= WIRE_CHUNK + 1) {
      wire->endTransmission();
      wire->beginTransmission(i2caddr);
      wire->write((uint8_t)0x00);
      sent = 1;
    }
    wire->write(*c++);
    sent++;
  }
  wire->endTransmission();
}

bool Adafruit_SSD1306::begin(uint8_t vcs, uint8_t addr, bool, bool periphBegin) {
  if (!buffer && !(buffer = (uint8_t*)malloc(WIDTH * ((HEIGHT + 7) / 8)))) return false;
  clearDisplay();
  vccstate = vcs;
  i2caddr = addr;
  if (periphBegin) wire->begin();
  // Pastikan layar menjawab di alamatnya (seperti modul asli: tanpa ACK, perintah hilang).
  wire->beginTransmission(i2caddr);
  if (wire->endTransmission() != 0) return false;
  const bool ext = vccstate == SSD1306_EXTERNALVCC;
  contrast = HEIGHT == 32 ? 0x8F : (ext ? 0x9F : 0xCF);
  const uint8_t init[] = {
      SSD1306_DISPLAYOFF, 0xD5, 0x80, 0xA8, (uint8_t)(HEIGHT - 1), 0xD3, 0x00, 0x40,
      0x8D, (uint8_t)(ext ? 0x10 : 0x14), 0x20, 0x00, 0xA1, 0xC8,
      0xDA, (uint8_t)(HEIGHT == 32 ? 0x02 : 0x12), SSD1306_SETCONTRAST, contrast,
      0xD9, (uint8_t)(ext ? 0x22 : 0xF1), 0xDB, 0x40, 0xA4, SSD1306_NORMALDISPLAY, 0x2E, SSD1306_DISPLAYON};
  commandList(init, sizeof init);
  return true;
}

void Adafruit_SSD1306::drawPixel(int16_t x, int16_t y, uint16_t color) {
  if (x < 0 || x >= width() || y < 0 || y >= height()) return;
  switch (rotation) {
    case 1: {
      int16_t t = x;
      x = WIDTH - y - 1;
      y = t;
      break;
    }
    case 2:
      x = WIDTH - x - 1;
      y = HEIGHT - y - 1;
      break;
    case 3: {
      int16_t t = x;
      x = y;
      y = HEIGHT - t - 1;
      break;
    }
  }
  uint8_t& b = buffer[x + (y / 8) * WIDTH];
  uint8_t bit = 1 << (y & 7);
  if (color == SSD1306_WHITE) b |= bit;
  else if (color == SSD1306_BLACK) b &= ~bit;
  else if (color == SSD1306_INVERSE) b ^= bit;
}

void Adafruit_SSD1306::drawFastHLine(int16_t x, int16_t y, int16_t w, uint16_t color) {
  for (int16_t i = 0; i < w; i++) drawPixel(x + i, y, color);
}

void Adafruit_SSD1306::drawFastVLine(int16_t x, int16_t y, int16_t h, uint16_t color) {
  for (int16_t i = 0; i < h; i++) drawPixel(x, y + i, color);
}

bool Adafruit_SSD1306::getPixel(int16_t x, int16_t y) {
  if (x < 0 || x >= width() || y < 0 || y >= height()) return false;
  return buffer[x + (y / 8) * WIDTH] & (1 << (y & 7));
}

void Adafruit_SSD1306::clearDisplay() {
  if (buffer) memset(buffer, 0, WIDTH * ((HEIGHT + 7) / 8));
}

void Adafruit_SSD1306::display() {
  const uint8_t addr[] = {0x22, 0x00, 0xFF, 0x21, 0x00, (uint8_t)(WIDTH - 1)};
  commandList(addr, sizeof addr);
  uint16_t count = WIDTH * ((HEIGHT + 7) / 8);
  uint8_t* p = buffer;
  while (count) {
    wire->beginTransmission(i2caddr);
    wire->write((uint8_t)0x40);
    uint8_t n = count < WIRE_CHUNK ? count : WIRE_CHUNK;
    for (uint8_t i = 0; i < n; i++) wire->write(*p++);
    count -= n;
    wire->endTransmission();
  }
}

void Adafruit_SSD1306::invertDisplay(bool i) { ssd1306_command(i ? SSD1306_INVERTDISPLAY : SSD1306_NORMALDISPLAY); }

void Adafruit_SSD1306::dim(bool d) {
  const uint8_t c[] = {SSD1306_SETCONTRAST, (uint8_t)(d ? 0 : contrast)};
  commandList(c, sizeof c);
}

void Adafruit_SSD1306::startscrollright(uint8_t start, uint8_t stop) {
  const uint8_t c[] = {0x26, 0x00, start, 0x00, stop, 0x00, 0xFF, 0x2F};
  commandList(c, sizeof c);
}

void Adafruit_SSD1306::startscrollleft(uint8_t start, uint8_t stop) {
  const uint8_t c[] = {0x27, 0x00, start, 0x00, stop, 0x00, 0xFF, 0x2F};
  commandList(c, sizeof c);
}

void Adafruit_SSD1306::startscrolldiagright(uint8_t start, uint8_t stop) {
  const uint8_t c[] = {0xA3, 0x00, (uint8_t)HEIGHT, 0x29, 0x00, start, 0x00, stop, 0x01, 0x2F};
  commandList(c, sizeof c);
}

void Adafruit_SSD1306::startscrolldiagleft(uint8_t start, uint8_t stop) {
  const uint8_t c[] = {0xA3, 0x00, (uint8_t)HEIGHT, 0x2A, 0x00, start, 0x00, stop, 0x01, 0x2F};
  commandList(c, sizeof c);
}

void Adafruit_SSD1306::stopscroll() { ssd1306_command(0x2E); }
