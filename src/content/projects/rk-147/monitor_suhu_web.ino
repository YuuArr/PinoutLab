#include <WiFi.h>
#include <WebServer.h>
#include <DHT.h>

const char* NAMA_WIFI = "RumahKu";
const char* SANDI_WIFI = "sandi123";
const int PIN_DHT = 4;

DHT dht(PIN_DHT, DHT22);
WebServer server(80);

const char HALAMAN[] = R"html(<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Monitor Suhu</title>
<style>
body { font-family: sans-serif; text-align: center; padding: 20px; }
.kartu { display: inline-block; margin: 8px; padding: 16px 24px; border-radius: 12px; background: #eef6f0; }
.angka { font-size: 40px; font-weight: bold; }
</style>
</head><body>
<h1>Suhu Ruangan</h1>
<div class="kartu"><div class="angka" id="suhu">--</div>&deg;C</div>
<div class="kartu"><div class="angka" id="lembap">--</div>% lembap</div>
<p id="waktu">Menunggu data...</p>
<script>
function ambil() {
  fetch('/data')
    .then(function (r) { return r.json(); })
    .then(function (d) {
      document.getElementById('suhu').textContent = d.suhu.toFixed(1);
      document.getElementById('lembap').textContent = d.lembap.toFixed(0);
      document.getElementById('waktu').textContent = 'Diperbarui ' + new Date().toLocaleTimeString();
    });
}
ambil();
setInterval(ambil, 2000);
</script>
</body></html>)html";

void kirimHalaman() {
  server.send(200, "text/html", HALAMAN);
}

void kirimData() {
  float suhu = dht.readTemperature();
  float lembap = dht.readHumidity();
  if (isnan(suhu) || isnan(lembap)) {
    server.send(503, "application/json", "{\"error\":\"sensor tidak menjawab\"}");
    return;
  }
  String json = "{\"suhu\":";
  json += String(suhu, 1);
  json += ",\"lembap\":";
  json += String(lembap, 1);
  json += "}";
  Serial.print("GET /data -> ");
  Serial.println(json);
  server.send(200, "application/json", json);
}

void setup() {
  Serial.begin(115200);
  dht.begin();
  WiFi.begin(NAMA_WIFI, SANDI_WIFI);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }
  Serial.print("Buka di browser HP: http://");
  Serial.println(WiFi.localIP());
  server.on("/", kirimHalaman);
  server.on("/data", kirimData);
  server.begin();
}

void loop() {
  server.handleClient();
}
