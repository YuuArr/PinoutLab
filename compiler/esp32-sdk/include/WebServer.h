// WebServer tiruan (pustaka WebServer.h ESP32): permintaan datang dari browser HP virtual di simulator.
// Tidak ada soket atau jaringan sungguhan.
#pragma once
#include "Arduino.h"
#include "WiFi.h"

typedef enum { HTTP_ANY = -1, HTTP_DELETE = 0, HTTP_GET = 1, HTTP_HEAD = 2, HTTP_POST = 3, HTTP_PUT = 4 } HTTPMethod;

class WebServer {
 public:
  typedef void (*THandlerFunction)(void);
  explicit WebServer(int port = 80) { (void)port; }
  void on(const String& uri, THandlerFunction fn) { on(uri, HTTP_ANY, fn); }
  void on(const String& uri, HTTPMethod method, THandlerFunction fn);
  void onNotFound(THandlerFunction fn);
  void begin();
  void begin(int port) { (void)port; begin(); }
  void handleClient();
  void send(int code, const char* type = "text/plain", const String& content = String(""));
  void send(int code, const String& type, const String& content) { send(code, type.c_str(), content); }
  void sendHeader(const String& name, const String& value, bool first = false);
  String arg(const String& name);
  String arg(int i);
  String argName(int i);
  int args();
  bool hasArg(const String& name);
  String uri();
  HTTPMethod method();
  void close() {}
  void stop() {}

 private:
  static const int MAX_HANDLERS = 32;
  THandlerFunction handlers_[MAX_HANDLERS] = {};
  THandlerFunction notFound_ = nullptr;
  int notFoundId_ = -2;
};
