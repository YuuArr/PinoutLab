#include <ctype.h>
#include <stdarg.h>
#include <stdio.h>
#include "Arduino.h"
#include "UniversalTelegramBot.h"
#include "WebServer.h"
#include "Preferences.h"
#include "WiFi.h"
#include "Wire.h"

HardwareSerial Serial(0);
HardwareSerial Serial2(2);
WiFiClass WiFi;
TwoWire Wire;

// ---------- String ----------
void String::set(const char* s, unsigned int n) {
  buf_ = (char*)malloc(n + 1);
  memcpy(buf_, s, n);
  buf_[n] = 0;
  len_ = n;
}
void String::append(const char* s, unsigned int n) {
  char* nb = (char*)malloc(len_ + n + 1);
  memcpy(nb, buf_, len_);
  memcpy(nb + len_, s, n);
  nb[len_ + n] = 0;
  free(buf_);
  buf_ = nb;
  len_ += n;
}
void String::fromULong(unsigned long v, unsigned char base) {
  char t[40];
  if (base == 10) snprintf(t, sizeof t, "%lu", v);
  else if (base == 16) snprintf(t, sizeof t, "%lX", v);
  else if (base == 8) snprintf(t, sizeof t, "%lo", v);
  else {
    int i = 38;
    t[39] = 0;
    do { t[i--] = '0' + (v & 1); v >>= 1; } while (v && i >= 0);
    set(t + i + 1, strlen(t + i + 1));
    return;
  }
  set(t, strlen(t));
}
void String::fromLong(long v, unsigned char base) {
  if (base == 10 && v < 0) {
    char t[24];
    snprintf(t, sizeof t, "%ld", v);
    set(t, strlen(t));
  } else {
    fromULong((unsigned long)v, base);
  }
}
void String::fromDouble(double v, unsigned int decimals) {
  char t[64];
  if (isnan(v)) snprintf(t, sizeof t, "nan");
  else if (isinf(v)) snprintf(t, sizeof t, "inf");
  else snprintf(t, sizeof t, "%.*f", (int)decimals, v);
  set(t, strlen(t));
}
bool String::equalsIgnoreCase(const String& o) const {
  if (len_ != o.len_) return false;
  for (unsigned int i = 0; i < len_; i++) if (tolower((unsigned char)buf_[i]) != tolower((unsigned char)o.buf_[i])) return false;
  return true;
}
int String::indexOf(char c, unsigned int from) const {
  for (unsigned int i = from; i < len_; i++) if (buf_[i] == c) return (int)i;
  return -1;
}
int String::indexOf(const String& s, unsigned int from) const {
  if (from > len_) return -1;
  const char* p = strstr(buf_ + from, s.buf_);
  return p ? (int)(p - buf_) : -1;
}
int String::lastIndexOf(char c) const {
  for (int i = (int)len_ - 1; i >= 0; i--) if (buf_[i] == c) return i;
  return -1;
}
String String::substring(unsigned int from, unsigned int to) const {
  if (from > to) { unsigned int t = from; from = to; to = t; }
  if (from > len_) from = len_;
  if (to > len_) to = len_;
  String r;
  free(r.buf_);
  r.set(buf_ + from, to - from);
  return r;
}
void String::trim() {
  unsigned int a = 0, b = len_;
  while (a < b && isspace((unsigned char)buf_[a])) a++;
  while (b > a && isspace((unsigned char)buf_[b - 1])) b--;
  *this = substring(a, b);
}
void String::toUpperCase() { for (unsigned int i = 0; i < len_; i++) buf_[i] = (char)toupper((unsigned char)buf_[i]); }
void String::toLowerCase() { for (unsigned int i = 0; i < len_; i++) buf_[i] = (char)tolower((unsigned char)buf_[i]); }
void String::replace(const String& from, const String& to) {
  if (!from.len_) return;
  String out;
  unsigned int i = 0;
  while (i < len_) {
    if (i + from.len_ <= len_ && memcmp(buf_ + i, from.buf_, from.len_) == 0) { out += to; i += from.len_; }
    else { out += buf_[i]; i++; }
  }
  *this = out;
}
void String::remove(unsigned int index, unsigned int count) {
  if (index >= len_) return;
  if (count > len_ - index) count = len_ - index;
  *this = substring(0, index) + substring(index + count);
}

// ---------- Print / Stream ----------
size_t Print::printf(const char* fmt, ...) {
  char t[256];
  va_list ap;
  va_start(ap, fmt);
  int n = vsnprintf(t, sizeof t, fmt, ap);
  va_end(ap);
  if (n < 0) return 0;
  return write((const uint8_t*)t, n < (int)sizeof t ? (size_t)n : sizeof t - 1);
}
String Stream::readString() {
  String s;
  int c;
  while ((c = read()) >= 0) s += (char)c;
  return s;
}
String Stream::readStringUntil(char end) {
  String s;
  int c;
  while ((c = read()) >= 0 && c != end) s += (char)c;
  return s;
}
long Stream::parseInt() {
  String s;
  int c;
  while ((c = read()) >= 0) {
    if ((c >= '0' && c <= '9') || (c == '-' && s.isEmpty())) s += (char)c;
    else if (!s.isEmpty()) break;
  }
  return s.toInt();
}

// ---------- LEDC ----------
static double chan_freq[16];
static int chan_bits[16];
static int chan_pin[16];
static int pin_bits[40];
static double pin_freq[40];

double ledcSetup(int ch, double freq, int bits) {
  if (ch < 0 || ch > 15) return 0;
  chan_freq[ch] = freq;
  chan_bits[ch] = bits;
  return freq;
}
void ledcAttachPin(int pin, int ch) {
  if (ch >= 0 && ch < 16) chan_pin[ch] = pin + 1;
}
void ledcDetachPin(int pin) {
  for (int i = 0; i < 16; i++) if (chan_pin[i] == pin + 1) chan_pin[i] = 0;
  rk_pwm_set(pin, 0, 0);
}
bool ledcAttach(int pin, double freq, int bits) {
  if (pin < 0 || pin >= 40) return false;
  pin_bits[pin] = bits;
  pin_freq[pin] = freq;
  return true;
}
void ledcWrite(int chOrPin, uint32_t duty) {
  if (chOrPin >= 0 && chOrPin < 40 && pin_bits[chOrPin]) {
    double max = (double)((1u << pin_bits[chOrPin]) - 1);
    rk_pwm_set(chOrPin, pin_freq[chOrPin], duty * 10000.0 / max);
    return;
  }
  if (chOrPin < 0 || chOrPin > 15 || !chan_pin[chOrPin] || !chan_bits[chOrPin]) return;
  double max = (double)((1u << chan_bits[chOrPin]) - 1);
  rk_pwm_set(chan_pin[chOrPin] - 1, chan_freq[chOrPin], duty * 10000.0 / max);
}

// ---------- Telegram ----------
static String tg_field(int field) {
  char buf[512];
  int n = rk_tg_read(field, buf, sizeof buf - 1);
  if (n < 0) n = 0;
  if (n > (int)sizeof buf - 1) n = sizeof buf - 1;
  buf[n] = 0;
  return String(buf);
}

int UniversalTelegramBot::getUpdates(long offset) {
  (void)offset;
  int n = 0;
  while (n < MAX_MESSAGES && rk_tg_poll() > 0) {
    telegramMessage& m = messages[n];
    m.text = tg_field(0);
    m.chat_id = tg_field(1);
    m.from_name = tg_field(2);
    m.from_id = m.chat_id;
    m.type = "message";
    m.message_id = (int)(++last_message_received);
    rk_tg_pop();
    n++;
  }
  // Seperti aslinya, getUpdates butuh waktu jaringan.
  rk_sleep_us(50000);
  return n;
}

// ---------- Preferences ----------
bool Preferences::begin(const char* name, bool readOnly, const char*) {
  if (handle_ >= 0) rk_pref_end(handle_);
  handle_ = rk_pref_begin(name, strlen(name), readOnly ? 1 : 0);
  return handle_ >= 0;
}
void Preferences::end() {
  if (handle_ >= 0) rk_pref_end(handle_);
  handle_ = -1;
}
bool Preferences::clear() { return rk_pref_clear(handle_) != 0; }
bool Preferences::remove(const char* key) { return rk_pref_remove(handle_, key, strlen(key)) != 0; }
bool Preferences::isKey(const char* key) { return rk_pref_is_key(handle_, key, strlen(key)) != 0; }
size_t Preferences::freeEntries() { return (size_t)rk_pref_free(); }
size_t Preferences::putNum(const char* key, int type, double value, int bytes) {
  return (size_t)rk_pref_put_num(handle_, key, strlen(key), type, value, bytes);
}
double Preferences::getNum(const char* key, int type, double def) { return rk_pref_get_num(handle_, key, strlen(key), type, def); }
size_t Preferences::putString(const char* key, const char* value) {
  return (size_t)rk_pref_put_str(handle_, key, strlen(key), value, strlen(value));
}
String Preferences::getString(const char* key, String def) {
  static char buf[4001];
  int n = rk_pref_get_str(handle_, key, strlen(key), buf, sizeof buf - 1);
  if (n < 0) return def;
  if (n > (int)sizeof buf - 1) n = sizeof buf - 1;
  buf[n] = 0;
  return String(buf);
}
size_t Preferences::getString(const char* key, char* value, size_t maxLen) {
  if (!maxLen) return 0;
  int n = rk_pref_get_str(handle_, key, strlen(key), value, maxLen - 1);
  if (n < 0) return 0;
  if (n > (int)maxLen - 1) n = maxLen - 1;
  value[n] = 0;
  return (size_t)n + 1;
}

// ---------- WebServer ----------
static String http_text(int (*read)(char*, size_t)) {
  static char buf[4096];
  int n = read(buf, sizeof buf - 1);
  if (n < 0) n = 0;
  if (n > (int)sizeof buf - 1) n = sizeof buf - 1;
  buf[n] = 0;
  return String(buf);
}

void WebServer::on(const String& uri, HTTPMethod method, THandlerFunction fn) {
  int m = method == HTTP_GET ? 1 : method == HTTP_POST ? 2 : 0;
  int id = rk_http_route(uri.c_str(), uri.length(), m);
  if (id >= 0 && id < MAX_HANDLERS) handlers_[id] = fn;
}
void WebServer::onNotFound(THandlerFunction fn) {
  notFound_ = fn;
  notFoundId_ = rk_http_not_found();
}
void WebServer::begin() { rk_http_begin(); }
void WebServer::handleClient() {
  int id = rk_http_next();
  if (id < 0) return;
  THandlerFunction fn = id == notFoundId_ ? notFound_ : (id < MAX_HANDLERS ? handlers_[id] : nullptr);
  if (fn) fn();
  rk_http_done();
}
void WebServer::send(int code, const char* type, const String& content) {
  rk_http_send(code, type, strlen(type), content.c_str(), content.length());
}
void WebServer::sendHeader(const String& name, const String& value, bool first) {
  (void)first;
  rk_http_header(name.c_str(), name.length(), value.c_str(), value.length());
}
static const char* g_arg_name;
static size_t g_arg_len;
static int g_arg_i;
String WebServer::arg(const String& name) {
  g_arg_name = name.c_str();
  g_arg_len = name.length();
  return http_text([](char* b, size_t c) { return rk_http_arg(g_arg_name, g_arg_len, b, c); });
}
bool WebServer::hasArg(const String& name) {
  char b[1];
  return rk_http_arg(name.c_str(), name.length(), b, 0) >= 0;
}
String WebServer::arg(int i) {
  g_arg_i = i;
  return http_text([](char* b, size_t c) { return rk_http_arg_at(g_arg_i, 1, b, c); });
}
String WebServer::argName(int i) {
  g_arg_i = i;
  return http_text([](char* b, size_t c) { return rk_http_arg_at(g_arg_i, 0, b, c); });
}
int WebServer::args() { return rk_http_arg_count(); }
String WebServer::uri() {
  return http_text([](char* b, size_t c) { return rk_http_info(0, b, c); });
}
HTTPMethod WebServer::method() { return rk_http_method() == 2 ? HTTP_POST : HTTP_GET; }

// ---------- titik masuk untuk simulator ----------
extern "C" {
__attribute__((export_name("rk_setup"))) void rk_setup() { setup(); }
__attribute__((export_name("rk_loop"))) void rk_loop() { loop(); }
}
