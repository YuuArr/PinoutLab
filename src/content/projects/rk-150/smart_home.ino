// Smart home ESP32: lampu relay (manual atau otomatis saat gelap), suhu dan kelembapan
// DHT22, alarm gerak PIR + buzzer. Semua diatur dari browser HP, pengaturan disimpan
// di Preferences sehingga tetap sama setelah listrik padam.
#include <WiFi.h>
#include <WebServer.h>
#include <Preferences.h>
#include <DHT.h>

const char* NAMA_WIFI = "Rumah";
const char* SANDI_WIFI = "sandi123";

const int PIN_DHT = 4;
const int PIN_LDR = 34;
const int PIN_PIR = 27;
const int PIN_RELAY = 26;    // relay aktif HIGH
const int PIN_BUZZER = 25;
const unsigned long JEDA_SENSOR = 2000;
const unsigned long LAMA_ALARM = 5000;

DHT dht(PIN_DHT, DHT22);
WebServer server(80);
Preferences memori;

// Pengaturan (tersimpan)
bool modeOtomatis = true;
bool lampuManual = false;
int ambangGelap = 30;        // persen cahaya; di bawah ini lampu menyala
bool alarmAktif = false;
int jumlahAlarm = 0;

// Keadaan sekarang
float suhu = NAN;
float kelembapan = NAN;
int cahaya = 0;
bool lampuNyala = false;
bool alarmBunyi = false;
unsigned long waktuAlarm = 0;
unsigned long waktuSensor = 0;

void muatPengaturan() {
  memori.begin("rumah", false);
  modeOtomatis = memori.getBool("otomatis", true);
  lampuManual = memori.getBool("lampu", false);
  ambangGelap = memori.getInt("ambang", 30);
  alarmAktif = memori.getBool("alarm", false);
  jumlahAlarm = memori.getInt("jmlAlarm", 0);
}

void bacaSensor() {
  cahaya = map(analogRead(PIN_LDR), 4095, 0, 0, 100);
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (!isnan(t) && !isnan(h)) {
    suhu = t;
    kelembapan = h;
  }
}

void aturLampu() {
  bool nyala = modeOtomatis ? cahaya < ambangGelap : lampuManual;
  if (nyala == lampuNyala) return;
  lampuNyala = nyala;
  digitalWrite(PIN_RELAY, nyala ? HIGH : LOW);
  Serial.printf("Lampu %s (%s, cahaya %d%%)\n", nyala ? "nyala" : "mati", modeOtomatis ? "otomatis" : "manual", cahaya);
}

void cekAlarm() {
  if (alarmBunyi) {
    // Bunyi putus-putus: 300 ms nyala, 300 ms diam.
    if ((millis() - waktuAlarm) / 300 % 2 == 0) tone(PIN_BUZZER, 2500);
    else noTone(PIN_BUZZER);
    if (millis() - waktuAlarm >= LAMA_ALARM) {
      alarmBunyi = false;
      noTone(PIN_BUZZER);
      Serial.println("Alarm berhenti");
    }
    return;
  }
  if (alarmAktif && digitalRead(PIN_PIR) == HIGH) {
    alarmBunyi = true;
    waktuAlarm = millis();
    jumlahAlarm++;
    memori.putInt("jmlAlarm", jumlahAlarm);
    Serial.printf("ALARM! Ada gerakan (ke-%d)\n", jumlahAlarm);
  }
}

// ---------- halaman web ----------

const char HALAMAN[] = R"html(<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Smart Home</title>
<style>
body { font-family: sans-serif; padding: 16px; }
.kotak { border: 1px solid #ccc; border-radius: 10px; padding: 12px; margin-bottom: 12px; }
.besar { font-size: 28px; font-weight: bold; }
button { padding: 10px 14px; margin: 4px 4px 0 0; border: 0; border-radius: 8px; background: #2c6e49; color: #fff; }
button.mati { background: #777; }
#alarm.bunyi { color: #c0392b; font-weight: bold; }
</style>
</head><body>
<h1>Smart Home</h1>
<div class="kotak">
  <div>Suhu <span class="besar" id="suhu">-</span> &deg;C</div>
  <div>Kelembapan <span class="besar" id="lembap">-</span> %</div>
  <div>Cahaya <span id="cahaya">-</span> %</div>
</div>
<div class="kotak">
  <div>Lampu: <b id="lampu">-</b> (mode <span id="mode">-</span>)</div>
  <button onclick="atur('mode=otomatis')">Otomatis</button>
  <button onclick="atur('mode=manual&lampu=1')">Nyalakan</button>
  <button class="mati" onclick="atur('mode=manual&lampu=0')">Matikan</button>
  <form onsubmit="atur('ambang=' + this.ambang.value); return false;">
    <label>Ambang gelap (%) <input name="ambang" type="number" min="0" max="100" size="4"></label>
    <button type="submit">Simpan</button>
  </form>
</div>
<div class="kotak">
  <div>Alarm gerak: <b id="alarm">-</b> (tercatat <span id="jumlah">0</span> kali)</div>
  <button onclick="atur('alarm=1')">Aktifkan</button>
  <button class="mati" onclick="atur('alarm=0')">Matikan</button>
</div>
<script>
function tampil(d) {
  document.getElementById('suhu').textContent = d.suhu;
  document.getElementById('lembap').textContent = d.kelembapan;
  document.getElementById('cahaya').textContent = d.cahaya;
  document.getElementById('lampu').textContent = d.lampu ? 'NYALA' : 'mati';
  document.getElementById('mode').textContent = d.otomatis ? 'otomatis' : 'manual';
  var a = document.getElementById('alarm');
  a.textContent = d.bunyi ? 'BERBUNYI!' : (d.alarm ? 'aktif' : 'mati');
  a.className = d.bunyi ? 'bunyi' : '';
  document.getElementById('jumlah').textContent = d.jumlahAlarm;
  var f = document.querySelector('input[name=ambang]');
  if (document.activeElement !== f) f.value = d.ambang;
}
function muat() {
  fetch('/data').then(function (r) { return r.json(); }).then(tampil);
}
function atur(q) {
  fetch('/atur?' + q).then(function (r) { return r.json(); }).then(tampil);
}
muat();
setInterval(muat, 2000);
</script>
</body></html>)html";

String angka(float v) {
  return isnan(v) ? String("null") : String(v, 1);
}

String dataJson() {
  String json = "{\"suhu\":" + angka(suhu) + ",\"kelembapan\":" + angka(kelembapan);
  json += ",\"cahaya\":" + String(cahaya);
  json += ",\"lampu\":" + String(lampuNyala ? "true" : "false");
  json += ",\"otomatis\":" + String(modeOtomatis ? "true" : "false");
  json += ",\"ambang\":" + String(ambangGelap);
  json += ",\"alarm\":" + String(alarmAktif ? "true" : "false");
  json += ",\"bunyi\":" + String(alarmBunyi ? "true" : "false");
  json += ",\"jumlahAlarm\":" + String(jumlahAlarm) + "}";
  return json;
}

void kirimHalaman() {
  server.send(200, "text/html", HALAMAN);
}

void kirimData() {
  server.send(200, "application/json", dataJson());
}

void aturDariWeb() {
  if (server.hasArg("mode")) {
    modeOtomatis = server.arg("mode") == "otomatis";
    memori.putBool("otomatis", modeOtomatis);
  }
  if (server.hasArg("lampu")) {
    lampuManual = server.arg("lampu") == "1";
    memori.putBool("lampu", lampuManual);
  }
  if (server.hasArg("ambang")) {
    ambangGelap = constrain(server.arg("ambang").toInt(), 0, 100);
    memori.putInt("ambang", ambangGelap);
  }
  if (server.hasArg("alarm")) {
    alarmAktif = server.arg("alarm") == "1";
    memori.putBool("alarm", alarmAktif);
    if (!alarmAktif && alarmBunyi) {
      alarmBunyi = false;
      noTone(PIN_BUZZER);
    }
  }
  Serial.printf("Pengaturan: %s, lampu manual %d, ambang %d%%, alarm %s\n",
                modeOtomatis ? "otomatis" : "manual", lampuManual, ambangGelap, alarmAktif ? "aktif" : "mati");
  aturLampu();
  kirimData();
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_RELAY, OUTPUT);
  pinMode(PIN_PIR, INPUT);
  digitalWrite(PIN_RELAY, LOW);
  dht.begin();
  muatPengaturan();
  Serial.printf("Pengaturan tersimpan: %s, ambang %d%%, alarm %s\n",
                modeOtomatis ? "otomatis" : "manual", ambangGelap, alarmAktif ? "aktif" : "mati");

  WiFi.begin(NAMA_WIFI, SANDI_WIFI);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }
  Serial.print("Buka di browser: http://");
  Serial.println(WiFi.localIP());

  server.on("/", kirimHalaman);
  server.on("/data", kirimData);
  server.on("/atur", aturDariWeb);
  server.begin();
  bacaSensor();
  aturLampu();
}

void loop() {
  server.handleClient();
  if (millis() - waktuSensor >= JEDA_SENSOR) {
    waktuSensor = millis();
    bacaSensor();
  }
  aturLampu();
  cekAlarm();
}
