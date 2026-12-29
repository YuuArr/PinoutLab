#include <WiFi.h>
#include <WebServer.h>
#include <ESP32Servo.h>

const char* NAMA_AP = "Rangkai-Servo";
const char* SANDI_AP = "12345678";
const int PIN_SERVO = 13;

WebServer server(80);
Servo servo;
int sudut = 90;

String halaman() {
  String html = "<!DOCTYPE html><html><head>";
  html += "<meta name='viewport' content='width=device-width, initial-scale=1'>";
  html += "<title>Servo WiFi</title></head>";
  html += "<body style='font-family:sans-serif;text-align:center;padding:20px'>";
  html += "<h1>Kendali Servo</h1>";
  html += "<p>Sudut: <b id='nilai'>" + String(sudut) + "</b>&deg;</p>";
  html += "<input type='range' min='0' max='180' value='" + String(sudut) + "' style='width:90%' ";
  html += "oninput='kirim(this.value)'>";
  html += "<script>function kirim(v){document.getElementById('nilai').textContent=v;";
  html += "fetch('/servo?sudut='+v);}</script></body></html>";
  return html;
}

void kirimHalaman() {
  server.send(200, "text/html", halaman());
}

void aturServo() {
  if (!server.hasArg("sudut")) {
    server.send(400, "text/plain", "Argumen sudut belum ada");
    return;
  }
  sudut = constrain(server.arg("sudut").toInt(), 0, 180);
  servo.write(sudut);
  Serial.print("Servo ke ");
  Serial.println(sudut);
  server.send(200, "text/plain", "OK");
}

void setup() {
  Serial.begin(115200);
  servo.setPeriodHertz(50);
  servo.attach(PIN_SERVO, 500, 2400);
  servo.write(sudut);
  WiFi.softAP(NAMA_AP, SANDI_AP);
  Serial.print("Sambungkan HP ke WiFi ");
  Serial.println(NAMA_AP);
  Serial.print("lalu buka http://");
  Serial.println(WiFi.softAPIP());
  server.on("/", kirimHalaman);
  server.on("/servo", aturServo);
  server.begin();
}

void loop() {
  server.handleClient();
}
