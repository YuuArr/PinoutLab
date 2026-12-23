// Lampu teras otomatis: PIR, modul LDR, dan LED RGB di ESP32
const int PIR = 27;
const int LDR = 34;
const int MERAH = 25;
const int HIJAU = 26;
const int BIRU = 33;
const int GELAP = 2500;
const unsigned long LAMA_NYALA = 10000;

int r = 0, g = 0, b = 0;
unsigned long gerakTerakhir = 0;
bool adaGerak = false;

void setup() {
  Serial.begin(115200);
  pinMode(PIR, INPUT);
}

int dekati(int sekarang, int tujuan) {
  if (sekarang < tujuan) return sekarang + min(5, tujuan - sekarang);
  if (sekarang > tujuan) return sekarang - min(5, sekarang - tujuan);
  return sekarang;
}

void loop() {
  bool gelap = analogRead(LDR) > GELAP;
  if (digitalRead(PIR) == HIGH) {
    if (!adaGerak) Serial.println(gelap ? "Ada gerakan, lampu dinyalakan" : "Ada gerakan, tetapi masih terang");
    adaGerak = true;
    gerakTerakhir = millis();
  } else if (adaGerak && millis() - gerakTerakhir > LAMA_NYALA) {
    adaGerak = false;
    Serial.println("Tidak ada gerakan, lampu kembali redup");
  }

  int tr = 0, tg = 0, tb = 0;
  if (gelap && adaGerak) {
    tr = 255; tg = 255; tb = 255;
  } else if (gelap) {
    tb = 40;
  }
  r = dekati(r, tr);
  g = dekati(g, tg);
  b = dekati(b, tb);
  analogWrite(MERAH, r);
  analogWrite(HIJAU, g);
  analogWrite(BIRU, b);
  delay(20);
}
