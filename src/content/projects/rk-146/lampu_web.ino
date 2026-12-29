#include <WiFi.h>
#include <WebServer.h>

const char* NAMA_WIFI = "RumahKu";
const char* SANDI_WIFI = "sandi123";
const int LED = 4;

WebServer server(80);
bool nyala = false;

String halaman() {
  String html = "<!DOCTYPE html><html><head>";
  html += "<meta name='viewport' content='width=device-width, initial-scale=1'>";
  html += "<title>Lampu ESP32</title><style>";
  html += "body{font-family:sans-serif;text-align:center;padding:24px}";
  html += "a{display:inline-block;margin:8px;padding:14px 26px;border-radius:10px;color:#fff;text-decoration:none;font-size:20px}";
  html += ".on{background:#2fa552}.off{background:#555}";
  html += "</style></head><body><h1>Lampu Kamar</h1><p>Status: <b>";
  html += nyala ? "NYALA" : "MATI";
  html += "</b></p><a class='on' href='/on'>Nyalakan</a>";
  html += "<a class='off' href='/off'>Matikan</a></body></html>";
  return html;
}

void kirimHalaman() {
  server.send(200, "text/html", halaman());
}

void lampuNyala() {
  nyala = true;
  digitalWrite(LED, HIGH);
  Serial.println("Permintaan /on: LED menyala");
  kirimHalaman();
}

void lampuMati() {
  nyala = false;
  digitalWrite(LED, LOW);
  Serial.println("Permintaan /off: LED mati");
  kirimHalaman();
}

void tidakAda() {
  server.send(404, "text/plain", "Halaman tidak ditemukan");
}

void setup() {
  Serial.begin(115200);
  pinMode(LED, OUTPUT);
  WiFi.begin(NAMA_WIFI, SANDI_WIFI);
  Serial.print("Menyambung ke WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();
  Serial.print("Buka di browser HP: http://");
  Serial.println(WiFi.localIP());

  server.on("/", kirimHalaman);
  server.on("/on", lampuNyala);
  server.on("/off", lampuMati);
  server.onNotFound(tidakAda);
  server.begin();
}

void loop() {
  server.handleClient();
}
