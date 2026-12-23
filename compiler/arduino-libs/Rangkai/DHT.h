// Sensor DHT11/DHT22 lewat protokol satu kabel. API sama dengan DHT sensor library (Adafruit)
// yang umum dipakai; ditulis ulang untuk Rangkai.
#pragma once
#include <Arduino.h>

#define DHT11 11
#define DHT21 21
#define DHT22 22
#define AM2301 21
#define AM2302 22

class DHT {
 public:
  DHT(uint8_t pin, uint8_t type, uint8_t count = 6);
  void begin(uint8_t usecPullTime = 55);
  /** Suhu °C (atau °F); NAN bila sensor tidak menjawab. */
  float readTemperature(bool fahrenheit = false, bool force = false);
  /** Kelembapan relatif %; NAN bila sensor tidak menjawab. */
  float readHumidity(bool force = false);
  float convertCtoF(float c) { return c * 1.8f + 32; }
  float convertFtoC(float f) { return (f - 32) * 0.55555f; }
  float computeHeatIndex(float temperature, float percentHumidity, bool isFahrenheit = true);
  bool read(bool force = false);

 private:
  uint32_t expectPulse(bool level);
  uint8_t data_[5];
  uint8_t pin_, type_, pullTime_ = 55;
  uint32_t lastRead_ = 0;
  bool lastResult_ = false, hasRead_ = false;
};
