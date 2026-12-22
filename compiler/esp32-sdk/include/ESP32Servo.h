// ESP32Servo tiruan: pulsa servo dikirim sebagai PWM 50 Hz ke simulator.
#pragma once
#include "Arduino.h"

class ESP32PWM {
 public:
  static void allocateTimer(int) {}
};

class Servo {
 public:
  int attach(int pin, int minUs = 500, int maxUs = 2400) { pin_ = pin; min_ = minUs; max_ = maxUs; writeMicroseconds(us_); return 1; }
  void detach() { if (pin_ >= 0) rk_pwm_set(pin_, 0, 0); pin_ = -1; }
  void setPeriodHertz(int hz) { hz_ = hz; }
  void write(int value) {
    if (value < 200) {
      int a = value < 0 ? 0 : value > 180 ? 180 : value;
      angle_ = a;
      writeMicroseconds(min_ + (max_ - min_) * a / 180);
    } else {
      writeMicroseconds(value);
    }
  }
  void writeMicroseconds(int us) {
    us_ = us;
    if (pin_ >= 0) rk_pwm_set(pin_, hz_, us * hz_ / 100.0);
  }
  int read() { return angle_; }
  int readMicroseconds() { return us_; }
  bool attached() { return pin_ >= 0; }

 private:
  int pin_ = -1, min_ = 500, max_ = 2400, hz_ = 50, us_ = 1500, angle_ = 90;
};
