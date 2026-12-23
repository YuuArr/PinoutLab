// Termostat kipas: DHT22, relay, dan LCD 16x2 I2C di ESP32
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <DHT.h>

const int PIN_DHT = 4;
const int RELAY = 26;
const float SELISIH = 0.5;

LiquidCrystal_I2C lcd(0x27, 16, 2);
DHT dht(PIN_DHT, DHT22);

float target = 30.0;
bool kipas = false;
unsigned long terakhir = 0;
String perintah = "";

void setup() {
  Serial.begin(115200);
  pinMode(RELAY, OUTPUT);
  digitalWrite(RELAY, LOW);
  dht.begin();
  lcd.init();
  lcd.backlight();
  Serial.println("Ketik suhu target (15-40), mis. 27.5");
}

void bacaPerintah() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c != '\n') {
      perintah += c;
      continue;
    }
    float baru = perintah.toFloat();
    perintah = "";
    if (baru >= 15 && baru <= 40) {
      target = baru;
      Serial.print("Target baru: ");
      Serial.println(target, 1);
    } else {
      Serial.println("Target harus 15 sampai 40");
    }
  }
}

void atur(float suhu) {
  if (!kipas && suhu > target + SELISIH) kipas = true;
  if (kipas && suhu < target - SELISIH) kipas = false;
  digitalWrite(RELAY, kipas ? HIGH : LOW);
}

void loop() {
  bacaPerintah();
  if (millis() - terakhir < 2000) return;
  terakhir = millis();

  float suhu = dht.readTemperature();
  if (isnan(suhu)) {
    digitalWrite(RELAY, LOW);
    lcd.setCursor(0, 0);
    lcd.print("Sensor gagal!   ");
    return;
  }
  atur(suhu);

  lcd.setCursor(0, 0);
  lcd.print(suhu, 1);
  lcd.print(" / ");
  lcd.print(target, 1);
  lcd.print(" C   ");
  lcd.setCursor(0, 1);
  lcd.print(kipas ? "Kipas: NYALA    " : "Kipas: mati     ");

  Serial.printf("Suhu %.1f C, target %.1f C, kipas %s\n", suhu, target, kipas ? "nyala" : "mati");
}
