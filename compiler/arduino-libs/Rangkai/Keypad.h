// Pemindai keypad matriks. API sama dengan Keypad (Mark Stanley & Alexander Brevig) yang umum
// dipakai: makeKeymap, getKey, waitForKey, getState; ditulis ulang untuk Rangkai.
#pragma once
#include <Arduino.h>

#define makeKeymap(x) ((char*)x)
#define NO_KEY '\0'
typedef char KeypadEvent;
enum KeyState { IDLE, PRESSED, HOLD, RELEASED };

class Keypad {
 public:
  Keypad(char* userKeymap, byte* rowPins, byte* colPins, byte numRows, byte numCols);
  /** Tombol yang baru ditekan (sekali per tekanan), atau NO_KEY. */
  char getKey();
  /** Tunggu sampai ada tombol ditekan. */
  char waitForKey();
  KeyState getState();
  bool isPressed(char key);
  void setDebounceTime(unsigned int ms);
  void setHoldTime(unsigned int ms);

 private:
  char scan();
  char* keymap_;
  byte* rows_;
  byte* cols_;
  byte nRows_, nCols_;
  char current_ = NO_KEY;
  unsigned long lastScan_ = 0;
  unsigned long pressedAt_ = 0;
  unsigned int debounce_ = 10;
  unsigned int hold_ = 500;
  KeyState state_ = IDLE;
  bool begun_ = false;
};
