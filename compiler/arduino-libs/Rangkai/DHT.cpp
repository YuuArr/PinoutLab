#include "DHT.h"

static const uint32_t TIMEOUT = 0xFFFFFFFFUL;
/** Batas menunggu satu pulsa (µs). Pulsa terpanjang DHT22 adalah 80 µs. */
static const uint32_t PULSE_LIMIT_US = 1000;
/** DHT22 butuh jeda 2 detik antar pembacaan. */
static const uint32_t MIN_INTERVAL_MS = 2000;

DHT::DHT(uint8_t pin, uint8_t type, uint8_t) : pin_(pin), type_(type) {}

void DHT::begin(uint8_t usecPullTime) {
  pullTime_ = usecPullTime;
  pinMode(pin_, INPUT_PULLUP);
  // Pembacaan pertama boleh langsung dilakukan.
  lastRead_ = millis() - MIN_INTERVAL_MS;
}

uint32_t DHT::expectPulse(bool level) {
  uint32_t start = micros();
  while (digitalRead(pin_) == level) {
    if (micros() - start > PULSE_LIMIT_US) return TIMEOUT;
  }
  return micros() - start;
}

bool DHT::read(bool force) {
  uint32_t now = millis();
  if (!force && hasRead_ && now - lastRead_ < MIN_INTERVAL_MS) return lastResult_;
  hasRead_ = true;
  lastRead_ = now;
  for (int i = 0; i < 5; i++) data_[i] = 0;

  // Sinyal mulai: tarik LOW (DHT22 ≥ 1 ms, DHT11 ≥ 18 ms), lalu lepas.
  pinMode(pin_, INPUT_PULLUP);
  delay(1);
  pinMode(pin_, OUTPUT);
  digitalWrite(pin_, LOW);
  if (type_ == DHT11) delay(20);
  else delayMicroseconds(1100);
  pinMode(pin_, INPUT_PULLUP);
  delayMicroseconds(pullTime_);

  lastResult_ = false;
  if (expectPulse(LOW) == TIMEOUT) return false;
  if (expectPulse(HIGH) == TIMEOUT) return false;
  for (int i = 0; i < 40; i++) {
    uint32_t low = expectPulse(LOW);
    uint32_t high = expectPulse(HIGH);
    if (low == TIMEOUT || high == TIMEOUT) return false;
    // HIGH 26–28 µs = 0, 70 µs = 1; pembandingnya LOW 50 µs.
    data_[i / 8] <<= 1;
    if (high > low) data_[i / 8] |= 1;
  }
  lastResult_ = data_[4] == ((data_[0] + data_[1] + data_[2] + data_[3]) & 0xFF);
  return lastResult_;
}

float DHT::readTemperature(bool fahrenheit, bool force) {
  if (!read(force)) return NAN;
  float t;
  if (type_ == DHT11) {
    t = data_[2] + (data_[3] & 0x0F) * 0.1f;
  } else {
    t = (((uint16_t)(data_[2] & 0x7F)) << 8 | data_[3]) * 0.1f;
    if (data_[2] & 0x80) t = -t;
  }
  return fahrenheit ? convertCtoF(t) : t;
}

float DHT::readHumidity(bool force) {
  if (!read(force)) return NAN;
  if (type_ == DHT11) return data_[0] + data_[1] * 0.1f;
  return (((uint16_t)data_[0]) << 8 | data_[1]) * 0.1f;
}

float DHT::computeHeatIndex(float temperature, float percentHumidity, bool isFahrenheit) {
  float t = isFahrenheit ? temperature : convertCtoF(temperature);
  float hi = 0.5f * (t + 61.0f + ((t - 68.0f) * 1.2f) + (percentHumidity * 0.094f));
  if (hi > 79) {
    hi = -42.379f + 2.04901523f * t + 10.14333127f * percentHumidity - 0.22475541f * t * percentHumidity -
         0.00683783f * t * t - 0.05481717f * percentHumidity * percentHumidity + 0.00122874f * t * t * percentHumidity +
         0.00085282f * t * percentHumidity * percentHumidity - 0.00000199f * t * t * percentHumidity * percentHumidity;
  }
  return isFahrenheit ? hi : convertFtoC(hi);
}
