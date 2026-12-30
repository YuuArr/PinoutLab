// Absensi RFID ESP32: kartu ditempel, jumlah hadir disimpan di Preferences (tetap ada
// walau listrik padam), LCD menyapa, dan rekap bisa dibuka di browser HP.
#include <WiFi.h>
#include <WebServer.h>
#include <Preferences.h>
#include <SPI.h>
#include <MFRC522.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

const char* NAMA_WIFI = "Sekolah";
const char* SANDI_WIFI = "sandi123";

const int PIN_SS = 5;
const int PIN_RST = 4;
const int PIN_BUZZER = 25;
const unsigned long JEDA_KARTU = 3000;   // kartu yang sama diabaikan 3 detik
const unsigned long LAMA_PESAN = 2500;   // pesan di LCD sebelum kembali ke layar awal

const int JUMLAH_SISWA = 3;
const char* NAMA[JUMLAH_SISWA] = {"Andi", "Bunga", "Citra"};
const byte UID[JUMLAH_SISWA][4] = {
  {0x7A, 0x3F, 0x21, 0xC4},
  {0x93, 0x5E, 0x0B, 0x1D},
  {0xE4, 0x12, 0x8A, 0x60},
};

MFRC522 rfid(PIN_SS, PIN_RST);
LiquidCrystal_I2C lcd(0x27, 16, 2);
WebServer server(80);
Preferences memori;

int hadir[JUMLAH_SISWA];
int urutan = 0;                 // nomor absen terakhir, ikut tersimpan
int terakhirSiswa = -1;
unsigned long terakhirWaktu = 0;
unsigned long waktuPesan = 0;
bool adaPesan = false;

String kunciHadir(int i) {
  return "hadir" + String(i);
}

void muatMemori() {
  memori.begin("absensi", false);
  urutan = memori.getInt("urutan", 0);
  for (int i = 0; i < JUMLAH_SISWA; i++) {
    hadir[i] = memori.getInt(kunciHadir(i).c_str(), 0);
  }
}

void layarAwal() {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Tempel kartu");
  lcd.setCursor(0, 1);
  lcd.print("Total absen: ");
  lcd.print(urutan);
  adaPesan = false;
}

void tampilkan(String baris1, String baris2) {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print(baris1);
  lcd.setCursor(0, 1);
  lcd.print(baris2);
  adaPesan = true;
  waktuPesan = millis();
}

int cariSiswa() {
  if (rfid.uid.size != 4) return -1;
  for (int i = 0; i < JUMLAH_SISWA; i++) {
    bool sama = true;
    for (byte j = 0; j < 4; j++) {
      if (rfid.uid.uidByte[j] != UID[i][j]) sama = false;
    }
    if (sama) return i;
  }
  return -1;
}

void catatHadir(int i) {
  hadir[i]++;
  urutan++;
  memori.putInt(kunciHadir(i).c_str(), hadir[i]);
  memori.putInt("urutan", urutan);
  memori.putString("terakhir", NAMA[i]);
  tone(PIN_BUZZER, 2000, 120);
  tampilkan("Hadir: " + String(NAMA[i]), "Ke-" + String(hadir[i]) + " kali");
  Serial.printf("Absen #%d: %s (hadir %d kali)\n", urutan, NAMA[i], hadir[i]);
}

void tolakKartu() {
  tone(PIN_BUZZER, 300, 700);
  tampilkan("Kartu tidak", "terdaftar!");
  Serial.print("Kartu tidak terdaftar:");
  for (byte i = 0; i < rfid.uid.size; i++) Serial.printf(" %02X", rfid.uid.uidByte[i]);
  Serial.println();
}

void bacaKartu() {
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;
  int i = cariSiswa();
  if (i < 0) {
    tolakKartu();
  } else if (i == terakhirSiswa && millis() - terakhirWaktu < JEDA_KARTU) {
    Serial.printf("%s sudah tercatat, tunggu sebentar\n", NAMA[i]);
  } else {
    catatHadir(i);
    terakhirSiswa = i;
    terakhirWaktu = millis();
  }
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
}

// ---------- halaman web ----------

const char HALAMAN[] = R"html(<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rekap Absensi</title>
<style>
body { font-family: sans-serif; padding: 16px; }
table { border-collapse: collapse; width: 100%; }
th, td { padding: 8px; border-bottom: 1px solid #ccc; text-align: left; }
td.angka { text-align: right; font-weight: bold; }
button { margin-top: 16px; padding: 10px 16px; border: 0; border-radius: 8px; background: #c0392b; color: #fff; }
</style>
</head><body>
<h1>Rekap Absensi</h1>
<p>Absen terakhir: <b id="terakhir">-</b> (total <span id="total">0</span>)</p>
<table>
<thead><tr><th>Nama</th><th>Hadir</th></tr></thead>
<tbody id="isi"></tbody>
</table>
<form method="POST" action="/reset" onsubmit="return confirm('Hapus semua data absensi?')">
<button type="submit">Hapus rekap</button>
</form>
<script>
function muat() {
  fetch('/data').then(function (r) { return r.json(); }).then(function (d) {
    document.getElementById('terakhir').textContent = d.terakhir || '-';
    document.getElementById('total').textContent = d.total;
    var isi = '';
    d.siswa.forEach(function (s) {
      isi += '<tr><td>' + s.nama + '</td><td class="angka">' + s.hadir + '</td></tr>';
    });
    document.getElementById('isi').innerHTML = isi;
  });
}
muat();
setInterval(muat, 2000);
</script>
</body></html>)html";

void kirimHalaman() {
  server.send(200, "text/html", HALAMAN);
}

void kirimData() {
  String json = "{\"total\":" + String(urutan);
  json += ",\"terakhir\":\"" + memori.getString("terakhir", "") + "\",\"siswa\":[";
  for (int i = 0; i < JUMLAH_SISWA; i++) {
    if (i > 0) json += ",";
    json += "{\"nama\":\"" + String(NAMA[i]) + "\",\"hadir\":" + String(hadir[i]) + "}";
  }
  json += "]}";
  server.send(200, "application/json", json);
}

void hapusRekap() {
  memori.clear();
  urutan = 0;
  for (int i = 0; i < JUMLAH_SISWA; i++) hadir[i] = 0;
  Serial.println("Rekap absensi dihapus dari browser");
  layarAwal();
  server.sendHeader("Location", "/");
  server.send(303, "text/plain", "Rekap dihapus");
}

void setup() {
  Serial.begin(115200);
  Wire.begin();
  lcd.init();
  lcd.backlight();
  SPI.begin();
  rfid.PCD_Init();
  muatMemori();
  Serial.printf("Data tersimpan: %d absen\n", urutan);

  lcd.print("Menyambung WiFi");
  WiFi.begin(NAMA_WIFI, SANDI_WIFI);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }
  Serial.print("Rekap di browser: http://");
  Serial.println(WiFi.localIP());

  server.on("/", kirimHalaman);
  server.on("/data", kirimData);
  server.on("/reset", HTTP_POST, hapusRekap);
  server.begin();
  layarAwal();
}

void loop() {
  server.handleClient();
  bacaKartu();
  if (adaPesan && millis() - waktuPesan >= LAMA_PESAN) layarAwal();
}
