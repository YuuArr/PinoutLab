// WiFi tiruan: selalu tersambung setelah begin(); tidak ada jaringan sungguhan.
#pragma once
#include "Arduino.h"

typedef enum { WL_IDLE_STATUS = 0, WL_NO_SSID_AVAIL = 1, WL_CONNECTED = 3, WL_CONNECT_FAILED = 4, WL_DISCONNECTED = 6 } wl_status_t;
typedef enum { WIFI_OFF = 0, WIFI_STA = 1, WIFI_AP = 2, WIFI_AP_STA = 3 } wifi_mode_t;

class IPAddress {
 public:
  explicit IPAddress(bool ap = false) : ap_(ap) {}
  String toString() const {
    char buf[32];
    int n = rk_wifi_ip(ap_ ? 1 : 0, buf, sizeof buf - 1);
    buf[n < 0 ? 0 : n] = 0;
    return String(buf);
  }
  operator String() const { return toString(); }

 private:
  bool ap_;
};
inline size_t operator<<(Print& p, const IPAddress& ip) { return p.print(ip.toString()); }

class WiFiClass {
 public:
  void begin(const char* ssid, const char* pass = nullptr) { (void)pass; rk_wifi_begin(ssid, strlen(ssid)); }
  wl_status_t status() { return (wl_status_t)rk_wifi_status(); }
  bool mode(wifi_mode_t) { return true; }
  bool disconnect(bool = false) { return true; }
  bool isConnected() { return status() == WL_CONNECTED; }
  IPAddress localIP() { return IPAddress(false); }
  bool softAP(const char* ssid, const char* pass = nullptr) { (void)pass; rk_wifi_ap(ssid, strlen(ssid)); return true; }
  IPAddress softAPIP() { return IPAddress(true); }
  bool setSleep(bool) { return true; }
};
extern WiFiClass WiFi;

class Client {
 public:
  virtual ~Client() {}
};
class WiFiClient : public Client {};
