// Adafruit_SSD1306 versi Rangkai: API sama dengan Adafruit SSD1306 2.5 untuk layar OLED I2C
// 128x64 / 128x32. Penyangga gambar di RAM board, dikirim ke layar saat display().
#pragma once
#include <Arduino.h>
#include <Wire.h>
#include "Adafruit_GFX.h"

#define SSD1306_BLACK 0
#define SSD1306_WHITE 1
#define SSD1306_INVERSE 2
#define BLACK SSD1306_BLACK
#define WHITE SSD1306_WHITE
#define INVERSE SSD1306_INVERSE

#define SSD1306_EXTERNALVCC 0x01
#define SSD1306_SWITCHCAPVCC 0x02
#define SSD1306_DISPLAYOFF 0xAE
#define SSD1306_DISPLAYON 0xAF
#define SSD1306_INVERTDISPLAY 0xA7
#define SSD1306_NORMALDISPLAY 0xA6
#define SSD1306_SETCONTRAST 0x81

class Adafruit_SSD1306 : public Adafruit_GFX {
 public:
  Adafruit_SSD1306(uint8_t w, uint8_t h, TwoWire* twi = &Wire, int8_t rst_pin = -1, uint32_t clkDuring = 400000UL, uint32_t clkAfter = 100000UL);
  ~Adafruit_SSD1306();
  bool begin(uint8_t switchvcc = SSD1306_SWITCHCAPVCC, uint8_t i2caddr = 0x3C, bool reset = true, bool periphBegin = true);
  void display();
  void clearDisplay();
  void invertDisplay(bool i);
  void dim(bool dim);
  void drawPixel(int16_t x, int16_t y, uint16_t color) override;
  void drawFastHLine(int16_t x, int16_t y, int16_t w, uint16_t color) override;
  void drawFastVLine(int16_t x, int16_t y, int16_t h, uint16_t color) override;
  bool getPixel(int16_t x, int16_t y);
  uint8_t* getBuffer() { return buffer; }
  void ssd1306_command(uint8_t c);
  /** Gulir perangkat keras belum disimulasikan: perintah tetap dikirim, gambar tidak bergeser. */
  void startscrollright(uint8_t start, uint8_t stop);
  void startscrollleft(uint8_t start, uint8_t stop);
  void startscrolldiagright(uint8_t start, uint8_t stop);
  void startscrolldiagleft(uint8_t start, uint8_t stop);
  void stopscroll();

 private:
  void commandList(const uint8_t* c, uint8_t n);
  TwoWire* wire;
  uint8_t* buffer = 0;
  uint8_t i2caddr = 0x3C, vccstate = SSD1306_SWITCHCAPVCC, contrast = 0x8F;
};
