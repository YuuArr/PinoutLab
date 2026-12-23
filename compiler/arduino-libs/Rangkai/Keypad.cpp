#include "Keypad.h"

Keypad::Keypad(char* userKeymap, byte* rowPins, byte* colPins, byte numRows, byte numCols)
    : keymap_(userKeymap), rows_(rowPins), cols_(colPins), nRows_(numRows), nCols_(numCols) {}

/** Kolom dijadikan keluaran LOW satu per satu; baris dibaca dengan pull-up. LOW = tombol di persilangan ditekan. */
char Keypad::scan() {
  if (!begun_) {
    for (byte r = 0; r < nRows_; r++) pinMode(rows_[r], INPUT_PULLUP);
    begun_ = true;
  }
  char found = NO_KEY;
  for (byte c = 0; c < nCols_; c++) {
    pinMode(cols_[c], OUTPUT);
    digitalWrite(cols_[c], LOW);
    for (byte r = 0; r < nRows_; r++) {
      if (found == NO_KEY && digitalRead(rows_[r]) == LOW) found = keymap_[r * nCols_ + c];
    }
    digitalWrite(cols_[c], HIGH);
    pinMode(cols_[c], INPUT);
  }
  return found;
}

char Keypad::getKey() {
  unsigned long now = millis();
  if (now - lastScan_ < debounce_) return NO_KEY;
  lastScan_ = now;
  char k = scan();
  char fresh = NO_KEY;
  if (k != NO_KEY && k != current_) {
    fresh = k;
    state_ = PRESSED;
    pressedAt_ = now;
  } else if (k != NO_KEY && state_ == PRESSED && now - pressedAt_ >= hold_) {
    state_ = HOLD;
  } else if (k == NO_KEY && current_ != NO_KEY) {
    state_ = RELEASED;
  } else if (k == NO_KEY) {
    state_ = IDLE;
  }
  current_ = k;
  return fresh;
}

char Keypad::waitForKey() {
  char k;
  while ((k = getKey()) == NO_KEY) delay(1);
  return k;
}

KeyState Keypad::getState() { return state_; }
bool Keypad::isPressed(char key) { return current_ == key; }
void Keypad::setDebounceTime(unsigned int ms) { debounce_ = ms < 1 ? 1 : ms; }
void Keypad::setHoldTime(unsigned int ms) { hold_ = ms; }
