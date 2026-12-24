#include "Adafruit_GFX.h"
#include "rk_font5x7.h"

#ifndef pgm_read_byte
#define pgm_read_byte(addr) (*(const unsigned char*)(addr))
#endif

#define SWAP16(a, b) \
  {                  \
    int16_t t = a;   \
    a = b;           \
    b = t;           \
  }

Adafruit_GFX::Adafruit_GFX(int16_t w, int16_t h) : WIDTH(w), HEIGHT(h), _width(w), _height(h) {}

void Adafruit_GFX::setRotation(uint8_t r) {
  rotation = r & 3;
  _width = (rotation & 1) ? HEIGHT : WIDTH;
  _height = (rotation & 1) ? WIDTH : HEIGHT;
}

void Adafruit_GFX::drawLine(int16_t x0, int16_t y0, int16_t x1, int16_t y1, uint16_t color) {
  if (x0 == x1) {
    if (y0 > y1) SWAP16(y0, y1);
    drawFastVLine(x0, y0, y1 - y0 + 1, color);
    return;
  }
  if (y0 == y1) {
    if (x0 > x1) SWAP16(x0, x1);
    drawFastHLine(x0, y0, x1 - x0 + 1, color);
    return;
  }
  bool steep = abs(y1 - y0) > abs(x1 - x0);
  if (steep) {
    SWAP16(x0, y0);
    SWAP16(x1, y1);
  }
  if (x0 > x1) {
    SWAP16(x0, x1);
    SWAP16(y0, y1);
  }
  int16_t dx = x1 - x0, dy = abs(y1 - y0), err = dx / 2, ystep = y0 < y1 ? 1 : -1;
  for (; x0 <= x1; x0++) {
    if (steep) drawPixel(y0, x0, color);
    else drawPixel(x0, y0, color);
    err -= dy;
    if (err < 0) {
      y0 += ystep;
      err += dx;
    }
  }
}

void Adafruit_GFX::drawFastVLine(int16_t x, int16_t y, int16_t h, uint16_t color) {
  for (int16_t i = 0; i < h; i++) drawPixel(x, y + i, color);
}

void Adafruit_GFX::drawFastHLine(int16_t x, int16_t y, int16_t w, uint16_t color) {
  for (int16_t i = 0; i < w; i++) drawPixel(x + i, y, color);
}

void Adafruit_GFX::fillRect(int16_t x, int16_t y, int16_t w, int16_t h, uint16_t color) {
  for (int16_t i = x; i < x + w; i++) drawFastVLine(i, y, h, color);
}

void Adafruit_GFX::fillScreen(uint16_t color) { fillRect(0, 0, _width, _height, color); }

void Adafruit_GFX::drawRect(int16_t x, int16_t y, int16_t w, int16_t h, uint16_t color) {
  drawFastHLine(x, y, w, color);
  drawFastHLine(x, y + h - 1, w, color);
  drawFastVLine(x, y, h, color);
  drawFastVLine(x + w - 1, y, h, color);
}

void Adafruit_GFX::drawCircle(int16_t x0, int16_t y0, int16_t r, uint16_t color) {
  int16_t f = 1 - r, ddx = 1, ddy = -2 * r, x = 0, y = r;
  drawPixel(x0, y0 + r, color);
  drawPixel(x0, y0 - r, color);
  drawPixel(x0 + r, y0, color);
  drawPixel(x0 - r, y0, color);
  while (x < y) {
    if (f >= 0) {
      y--;
      ddy += 2;
      f += ddy;
    }
    x++;
    ddx += 2;
    f += ddx;
    drawPixel(x0 + x, y0 + y, color);
    drawPixel(x0 - x, y0 + y, color);
    drawPixel(x0 + x, y0 - y, color);
    drawPixel(x0 - x, y0 - y, color);
    drawPixel(x0 + y, y0 + x, color);
    drawPixel(x0 - y, y0 + x, color);
    drawPixel(x0 + y, y0 - x, color);
    drawPixel(x0 - y, y0 - x, color);
  }
}

void Adafruit_GFX::circleHelper(int16_t x0, int16_t y0, int16_t r, uint8_t corners, uint16_t color) {
  int16_t f = 1 - r, ddx = 1, ddy = -2 * r, x = 0, y = r;
  while (x < y) {
    if (f >= 0) {
      y--;
      ddy += 2;
      f += ddy;
    }
    x++;
    ddx += 2;
    f += ddx;
    if (corners & 0x4) {
      drawPixel(x0 + x, y0 + y, color);
      drawPixel(x0 + y, y0 + x, color);
    }
    if (corners & 0x2) {
      drawPixel(x0 + x, y0 - y, color);
      drawPixel(x0 + y, y0 - x, color);
    }
    if (corners & 0x8) {
      drawPixel(x0 - y, y0 + x, color);
      drawPixel(x0 - x, y0 + y, color);
    }
    if (corners & 0x1) {
      drawPixel(x0 - y, y0 - x, color);
      drawPixel(x0 - x, y0 - y, color);
    }
  }
}

void Adafruit_GFX::fillCircle(int16_t x0, int16_t y0, int16_t r, uint16_t color) {
  drawFastVLine(x0, y0 - r, 2 * r + 1, color);
  fillCircleHelper(x0, y0, r, 3, 0, color);
}

void Adafruit_GFX::fillCircleHelper(int16_t x0, int16_t y0, int16_t r, uint8_t corners, int16_t delta, uint16_t color) {
  int16_t f = 1 - r, ddx = 1, ddy = -2 * r, x = 0, y = r, px = x, py = y;
  delta++;
  while (x < y) {
    if (f >= 0) {
      y--;
      ddy += 2;
      f += ddy;
    }
    x++;
    ddx += 2;
    f += ddx;
    if (x < (y + 1)) {
      if (corners & 1) drawFastVLine(x0 + x, y0 - y, 2 * y + delta, color);
      if (corners & 2) drawFastVLine(x0 - x, y0 - y, 2 * y + delta, color);
    }
    if (y != py) {
      if (corners & 1) drawFastVLine(x0 + py, y0 - px, 2 * px + delta, color);
      if (corners & 2) drawFastVLine(x0 - py, y0 - px, 2 * px + delta, color);
      py = y;
    }
    px = x;
  }
}

void Adafruit_GFX::drawRoundRect(int16_t x, int16_t y, int16_t w, int16_t h, int16_t r, uint16_t color) {
  int16_t m = (w < h ? w : h) / 2;
  if (r > m) r = m;
  drawFastHLine(x + r, y, w - 2 * r, color);
  drawFastHLine(x + r, y + h - 1, w - 2 * r, color);
  drawFastVLine(x, y + r, h - 2 * r, color);
  drawFastVLine(x + w - 1, y + r, h - 2 * r, color);
  circleHelper(x + r, y + r, r, 1, color);
  circleHelper(x + w - r - 1, y + r, r, 2, color);
  circleHelper(x + w - r - 1, y + h - r - 1, r, 4, color);
  circleHelper(x + r, y + h - r - 1, r, 8, color);
}

void Adafruit_GFX::fillRoundRect(int16_t x, int16_t y, int16_t w, int16_t h, int16_t r, uint16_t color) {
  int16_t m = (w < h ? w : h) / 2;
  if (r > m) r = m;
  fillRect(x + r, y, w - 2 * r, h, color);
  fillCircleHelper(x + w - r - 1, y + r, r, 1, h - 2 * r - 1, color);
  fillCircleHelper(x + r, y + r, r, 2, h - 2 * r - 1, color);
}

void Adafruit_GFX::drawTriangle(int16_t x0, int16_t y0, int16_t x1, int16_t y1, int16_t x2, int16_t y2, uint16_t color) {
  drawLine(x0, y0, x1, y1, color);
  drawLine(x1, y1, x2, y2, color);
  drawLine(x2, y2, x0, y0, color);
}

void Adafruit_GFX::fillTriangle(int16_t x0, int16_t y0, int16_t x1, int16_t y1, int16_t x2, int16_t y2, uint16_t color) {
  if (y0 > y1) {
    SWAP16(y0, y1);
    SWAP16(x0, x1);
  }
  if (y1 > y2) {
    SWAP16(y2, y1);
    SWAP16(x2, x1);
  }
  if (y0 > y1) {
    SWAP16(y0, y1);
    SWAP16(x0, x1);
  }
  if (y0 == y2) {
    int16_t a = x0, b = x0;
    if (x1 < a) a = x1;
    else if (x1 > b) b = x1;
    if (x2 < a) a = x2;
    else if (x2 > b) b = x2;
    drawFastHLine(a, y0, b - a + 1, color);
    return;
  }
  int32_t dx01 = x1 - x0, dy01 = y1 - y0, dx02 = x2 - x0, dy02 = y2 - y0, dx12 = x2 - x1, dy12 = y2 - y1, sa = 0, sb = 0;
  int16_t last = y1 == y2 ? y1 : y1 - 1, y;
  for (y = y0; y <= last; y++) {
    int16_t a = x0 + sa / dy01, b = x0 + sb / dy02;
    sa += dx01;
    sb += dx02;
    if (a > b) SWAP16(a, b);
    drawFastHLine(a, y, b - a + 1, color);
  }
  sa = (int32_t)dx12 * (y - y1);
  sb = (int32_t)dx02 * (y - y0);
  for (; y <= y2; y++) {
    int16_t a = x1 + sa / dy12, b = x0 + sb / dy02;
    sa += dx12;
    sb += dx02;
    if (a > b) SWAP16(a, b);
    drawFastHLine(a, y, b - a + 1, color);
  }
}

void Adafruit_GFX::drawBitmap(int16_t x, int16_t y, const uint8_t bitmap[], int16_t w, int16_t h, uint16_t color) {
  int16_t bw = (w + 7) / 8;
  uint8_t b = 0;
  for (int16_t j = 0; j < h; j++, y++) {
    for (int16_t i = 0; i < w; i++) {
      if (i & 7) b <<= 1;
      else b = pgm_read_byte(&bitmap[j * bw + i / 8]);
      if (b & 0x80) drawPixel(x + i, y, color);
    }
  }
}

void Adafruit_GFX::drawBitmap(int16_t x, int16_t y, const uint8_t bitmap[], int16_t w, int16_t h, uint16_t color, uint16_t bg) {
  int16_t bw = (w + 7) / 8;
  uint8_t b = 0;
  for (int16_t j = 0; j < h; j++, y++) {
    for (int16_t i = 0; i < w; i++) {
      if (i & 7) b <<= 1;
      else b = pgm_read_byte(&bitmap[j * bw + i / 8]);
      drawPixel(x + i, y, (b & 0x80) ? color : bg);
    }
  }
}

void Adafruit_GFX::drawChar(int16_t x, int16_t y, unsigned char c, uint16_t color, uint16_t bg, uint8_t size) {
  drawChar(x, y, c, color, bg, size, size);
}

void Adafruit_GFX::drawChar(int16_t x, int16_t y, unsigned char c, uint16_t color, uint16_t bg, uint8_t sx, uint8_t sy) {
  if (x >= _width || y >= _height || x + 6 * sx - 1 < 0 || y + 8 * sy - 1 < 0) return;
  // Seperti glcdfont klasik: tanpa cp437(), karakter ≥ 176 bergeser satu (247 = derajat).
  if (!_cp437 && c >= 176) c++;
  for (int8_t i = 0; i < 5; i++) {
    uint8_t line = pgm_read_byte(&rk_font5x7[c * 5 + i]);
    for (int8_t j = 0; j < 8; j++, line >>= 1) {
      if (line & 1) {
        if (sx == 1 && sy == 1) drawPixel(x + i, y + j, color);
        else fillRect(x + i * sx, y + j * sy, sx, sy, color);
      } else if (bg != color) {
        if (sx == 1 && sy == 1) drawPixel(x + i, y + j, bg);
        else fillRect(x + i * sx, y + j * sy, sx, sy, bg);
      }
    }
  }
  if (bg != color) {
    if (sx == 1 && sy == 1) drawFastVLine(x + 5, y, 8, bg);
    else fillRect(x + 5 * sx, y, sx, 8 * sy, bg);
  }
}

#ifdef __AVR__
size_t Adafruit_GFX::write(uint8_t c) { return writeChar(c); }
#endif

size_t Adafruit_GFX::writeChar(uint8_t c) {
  if (c == '\n') {
    cursor_x = 0;
    cursor_y += textsize_y * 8;
  } else if (c != '\r') {
    if (wrap && (cursor_x + textsize_x * 6) > _width) {
      cursor_x = 0;
      cursor_y += textsize_y * 8;
    }
    drawChar(cursor_x, cursor_y, c, textcolor, textbgcolor, textsize_x, textsize_y);
    cursor_x += textsize_x * 6;
  }
  return 1;
}

void Adafruit_GFX::charBounds(unsigned char c, int16_t* x, int16_t* y, int16_t* minx, int16_t* miny, int16_t* maxx, int16_t* maxy) {
  if (c == '\n') {
    *x = 0;
    *y += textsize_y * 8;
  } else if (c != '\r') {
    if (wrap && (*x + textsize_x * 6) > _width) {
      *x = 0;
      *y += textsize_y * 8;
    }
    int16_t x2 = *x + textsize_x * 6 - 1, y2 = *y + textsize_y * 8 - 1;
    if (x2 > *maxx) *maxx = x2;
    if (y2 > *maxy) *maxy = y2;
    if (*x < *minx) *minx = *x;
    if (*y < *miny) *miny = *y;
    *x += textsize_x * 6;
  }
}

void Adafruit_GFX::getTextBounds(const char* s, int16_t x, int16_t y, int16_t* x1, int16_t* y1, uint16_t* w, uint16_t* h) {
  int16_t minx = _width, miny = _height, maxx = -1, maxy = -1;
  *x1 = x;
  *y1 = y;
  *w = *h = 0;
  while (*s) charBounds((unsigned char)*s++, &x, &y, &minx, &miny, &maxx, &maxy);
  if (maxx >= minx) {
    *x1 = minx;
    *w = maxx - minx + 1;
  }
  if (maxy >= miny) {
    *y1 = miny;
    *h = maxy - miny + 1;
  }
}

void Adafruit_GFX::getTextBounds(const String& s, int16_t x, int16_t y, int16_t* x1, int16_t* y1, uint16_t* w, uint16_t* h) {
  getTextBounds(s.c_str(), x, y, x1, y1, w, h);
}
