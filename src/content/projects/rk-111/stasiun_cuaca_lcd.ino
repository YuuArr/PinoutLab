// Stasiun cuaca: DHT22 dan LCD 16x2 I2C
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <DHT.h>

const int PIN_DHT = 2;
const unsigned long JEDA = 2000;

LiquidCrystal_I2C lcd(0x27, 16, 2);
DHT dht(PIN_DHT, DHT22);

byte derajat[8] = {0x0C, 0x12, 0x12, 0x0C, 0x00, 0x00, 0x00, 0x00};
float suhuMin = 1000;
float suhuMaks = -1000;
unsigned long terakhir = 0;

void setup() {
  Serial.begin(9600);
  dht.begin();
  lcd.init();
  lcd.backlight();
  lcd.createChar(0, derajat);
  lcd.setCursor(0, 0);
  lcd.print("Stasiun cuaca");
  delay(1000);
  lcd.clear();
}

void tampil(float suhu, float lembap) {
  lcd.setCursor(0, 0);
  lcd.print("Suhu ");
  lcd.print(suhu, 1);
  lcd.write(byte(0));
  lcd.print("C   ");
  lcd.setCursor(0, 1);
  lcd.print("RH ");
  lcd.print(lembap, 0);
  lcd.print("% ");
  lcd.print(suhuMin, 0);
  lcd.print("-");
  lcd.print(suhuMaks, 0);
  lcd.print("   ");
}

void loop() {
  if (millis() - terakhir < JEDA) return;
  terakhir = millis();

  float suhu = dht.readTemperature();
  float lembap = dht.readHumidity();
  if (isnan(suhu) || isnan(lembap)) {
    lcd.setCursor(0, 0);
    lcd.print("Sensor gagal!   ");
    Serial.println("DHT22 tidak menjawab");
    return;
  }

  if (suhu < suhuMin) suhuMin = suhu;
  if (suhu > suhuMaks) suhuMaks = suhu;
  tampil(suhu, lembap);

  float terasa = dht.computeHeatIndex(suhu, lembap, false);
  Serial.print(suhu, 1);
  Serial.print(" C, RH ");
  Serial.print(lembap, 0);
  Serial.print(" %, terasa ");
  Serial.print(terasa, 1);
  Serial.println(" C");
}
