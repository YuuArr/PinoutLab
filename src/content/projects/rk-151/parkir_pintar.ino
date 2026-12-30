// Parkir pintar ESP32: tiga HC-SR04 (gerbang masuk + 2 slot), palang servo, LCD jumlah
// slot kosong, LED merah/hijau per slot, dan status parkir di browser HP.
// Jumlah mobil yang pernah masuk disimpan di Preferences.
#include <WiFi.h>
#include <WebServer.h>
#include <Preferences.h>
#include <ESP32Servo.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

const char* NAMA_WIFI = "Parkiran";
const char* SANDI_WIFI = "sandi123";

const int TRIG_GERBANG = 32, ECHO_GERBANG = 33;
const int JUMLAH_SLOT = 2;
const int TRIG_SLOT[JUMLAH_SLOT] = {25, 27};
const int ECHO_SLOT[JUMLAH_SLOT] = {26, 14};
const int LED_HIJAU[JUMLAH_SLOT] = {19, 16};
const int LED_MERAH[JUMLAH_SLOT] = {18, 4};
const int PIN_SERVO = 13;

const float JARAK_MOBIL = 15.0;    // cm: mobil di depan gerbang
const float JARAK_TERISI = 10.0;   // cm: slot terisi
const int SUDUT_TUTUP = 0;
const int SUDUT_BUKA = 90;
const unsigned long TUNDA_TUTUP = 2000;   // palang turun 2 detik setelah mobil lewat
const unsigned long JEDA_UKUR = 200;

Servo palang;
LiquidCrystal_I2C lcd(0x27, 16, 2);
WebServer server(80);
Preferences memori;

bool terisi[JUMLAH_SLOT];
float jarakSlot[JUMLAH_SLOT];
float jarakGerbang = 0;
bool palangBuka = false;
bool adaMobil = false;
unsigned long waktuMobilPergi = 0;
unsigned long waktuUkur = 0;
int jumlahMasuk = 0;
int tampilKosong = -1;
bool tampilAdaMobil = false;

float ukurJarak(int trig, int echo) {
  digitalWrite(trig, LOW);
  delayMicroseconds(2);
  digitalWrite(trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  long durasi = pulseIn(echo, HIGH, 30000);
  if (durasi == 0) return 400.0;   // tidak ada pantulan: anggap jauh
  return durasi * 0.0343 / 2;
}

int slotKosong() {
  int n = 0;
  for (int i = 0; i < JUMLAH_SLOT; i++) {
    if (!terisi[i]) n++;
  }
  return n;
}

void ukurSemua() {
  jarakGerbang = ukurJarak(TRIG_GERBANG, ECHO_GERBANG);
  for (int i = 0; i < JUMLAH_SLOT; i++) {
    jarakSlot[i] = ukurJarak(TRIG_SLOT[i], ECHO_SLOT[i]);
    bool isi = jarakSlot[i] < JARAK_TERISI;
    if (isi != terisi[i]) {
      terisi[i] = isi;
      Serial.printf("Slot %d %s\n", i + 1, isi ? "terisi" : "kosong");
    }
    digitalWrite(LED_HIJAU[i], isi ? LOW : HIGH);
    digitalWrite(LED_MERAH[i], isi ? HIGH : LOW);
  }
}

void aturPalang() {
  bool mobil = jarakGerbang < JARAK_MOBIL;
  if (mobil && !adaMobil) {
    if (slotKosong() > 0) {
      palang.write(SUDUT_BUKA);
      palangBuka = true;
      jumlahMasuk++;
      memori.putInt("masuk", jumlahMasuk);
      Serial.printf("Mobil masuk, palang dibuka (mobil ke-%d)\n", jumlahMasuk);
    } else {
      Serial.println("Parkir penuh, palang tetap tertutup");
    }
  }
  if (!mobil && adaMobil) waktuMobilPergi = millis();
  adaMobil = mobil;
  if (palangBuka && !adaMobil && millis() - waktuMobilPergi >= TUNDA_TUTUP) {
    palang.write(SUDUT_TUTUP);
    palangBuka = false;
    Serial.println("Palang ditutup");
  }
}

void perbaruiLcd() {
  int kosong = slotKosong();
  if (kosong == tampilKosong && adaMobil == tampilAdaMobil) return;
  tampilKosong = kosong;
  tampilAdaMobil = adaMobil;
  lcd.clear();
  lcd.setCursor(0, 0);
  if (kosong == 0) {
    lcd.print("PARKIR PENUH");
  } else {
    lcd.print("Slot kosong: ");
    lcd.print(kosong);
  }
  lcd.setCursor(0, 1);
  if (adaMobil && kosong > 0) {
    lcd.print("Silakan masuk");
  } else {
    lcd.print("S1:");
    lcd.print(terisi[0] ? "Isi " : "Ada ");
    lcd.print("S2:");
    lcd.print(terisi[1] ? "Isi" : "Ada");
  }
}

// ---------- halaman web ----------

const char HALAMAN[] = R"html(<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Parkir Pintar</title>
<style>
body { font-family: sans-serif; padding: 16px; }
.slot { display: inline-block; width: 120px; padding: 18px 0; margin: 6px; border-radius: 10px; text-align: center; color: #fff; font-weight: bold; }
.kosong { background: #2c8a4b; }
.isi { background: #b83227; }
</style>
</head><body>
<h1>Parkir Pintar</h1>
<p>Slot kosong: <b id="kosong">-</b> dari 2</p>
<div id="slot"></div>
<p>Palang: <b id="palang">-</b></p>
<p>Mobil masuk (total): <b id="masuk">0</b></p>
<script>
function muat() {
  fetch('/data').then(function (r) { return r.json(); }).then(function (d) {
    document.getElementById('kosong').textContent = d.kosong;
    document.getElementById('palang').textContent = d.palang ? 'terbuka' : 'tertutup';
    document.getElementById('masuk').textContent = d.masuk;
    var isi = '';
    d.slot.forEach(function (t, i) {
      isi += '<div class="slot ' + (t ? 'isi' : 'kosong') + '">Slot ' + (i + 1) + '<br>' + (t ? 'Terisi' : 'Kosong') + '</div>';
    });
    document.getElementById('slot').innerHTML = isi;
  });
}
muat();
setInterval(muat, 1000);
</script>
</body></html>)html";

void kirimHalaman() {
  server.send(200, "text/html", HALAMAN);
}

void kirimData() {
  String json = "{\"kosong\":" + String(slotKosong()) + ",\"slot\":[";
  for (int i = 0; i < JUMLAH_SLOT; i++) {
    if (i > 0) json += ",";
    json += terisi[i] ? "true" : "false";
  }
  json += "],\"palang\":" + String(palangBuka ? "true" : "false");
  json += ",\"masuk\":" + String(jumlahMasuk) + "}";
  server.send(200, "application/json", json);
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_GERBANG, OUTPUT);
  pinMode(ECHO_GERBANG, INPUT);
  for (int i = 0; i < JUMLAH_SLOT; i++) {
    pinMode(TRIG_SLOT[i], OUTPUT);
    pinMode(ECHO_SLOT[i], INPUT);
    pinMode(LED_HIJAU[i], OUTPUT);
    pinMode(LED_MERAH[i], OUTPUT);
    terisi[i] = false;
  }
  palang.setPeriodHertz(50);
  palang.attach(PIN_SERVO, 500, 2400);
  palang.write(SUDUT_TUTUP);
  Wire.begin();
  lcd.init();
  lcd.backlight();
  lcd.print("Menyambung WiFi");

  memori.begin("parkir", false);
  jumlahMasuk = memori.getInt("masuk", 0);
  Serial.printf("Total mobil masuk sejauh ini: %d\n", jumlahMasuk);

  WiFi.begin(NAMA_WIFI, SANDI_WIFI);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }
  Serial.print("Status parkir di browser: http://");
  Serial.println(WiFi.localIP());
  server.on("/", kirimHalaman);
  server.on("/data", kirimData);
  server.begin();
}

void loop() {
  server.handleClient();
  if (millis() - waktuUkur >= JEDA_UKUR) {
    waktuUkur = millis();
    ukurSemua();
    aturPalang();
    perbaruiLcd();
  }
}
