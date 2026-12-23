// Stasiun cuaca Bluetooth: DHT22, modul LDR, dan LCD di ESP32
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <DHT.h>
#include <BluetoothSerial.h>

const int PIN_DHT = 4;
const int LDR = 34;

LiquidCrystal_I2C lcd(0x27, 16, 2);
DHT dht(PIN_DHT, DHT22);
BluetoothSerial bt;

float suhu = 0, lembap = 0;
int cahaya = 0;
unsigned long terakhir = 0;
String perintah = "";

void setup() {
  dht.begin();
  lcd.init();
  lcd.backlight();
  bt.begin("Cuaca-Rangkai");
  lcd.setCursor(0, 0);
  lcd.print("Bluetooth siap");
}

void ukur() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (!isnan(t) && !isnan(h)) {
    suhu = t;
    lembap = h;
  }
  // AO modul LDR: makin terang, tegangannya makin kecil.
  cahaya = map(analogRead(LDR), 4095, 0, 0, 100);
}

void jawab(String p) {
  p.trim();
  p.toLowerCase();
  if (p == "suhu") {
    bt.printf("Suhu %.1f C, kelembapan %.0f %%\n", suhu, lembap);
  } else if (p == "cahaya") {
    bt.printf("Cahaya %d %%\n", cahaya);
  } else if (p == "semua") {
    bt.printf("Suhu %.1f C, RH %.0f %%, cahaya %d %%\n", suhu, lembap, cahaya);
  } else {
    bt.println("Perintah: suhu, cahaya, semua");
  }
  lcd.setCursor(0, 1);
  lcd.print("> ");
  lcd.print(p);
  lcd.print("              ");
}

void loop() {
  while (bt.available()) {
    char c = bt.read();
    if (c == '\n') {
      jawab(perintah);
      perintah = "";
    } else {
      perintah += c;
    }
  }

  if (millis() - terakhir >= 2000) {
    terakhir = millis();
    ukur();
    lcd.setCursor(0, 0);
    lcd.print(suhu, 1);
    lcd.print("C ");
    lcd.print(lembap, 0);
    lcd.print("% ");
    lcd.print(cahaya);
    lcd.print("%    ");
  }
}
