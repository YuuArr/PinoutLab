// Board 1 (Arduino Uno): membaca DHT22 dan cahaya, lalu mengirimnya ke ESP32 lewat Serial
#include <DHT.h>

const int PIN_DHT = A0;
const int LDR = A1;
const unsigned long JEDA = 2000;

DHT dht(PIN_DHT, DHT22);

void setup() {
  // TX (D1) tersambung ke RX2 ESP32 lewat pembagi tegangan; kecepatan harus sama di kedua board.
  Serial.begin(9600);
  dht.begin();
}

void loop() {
  float suhu = dht.readTemperature();
  float lembap = dht.readHumidity();
  int cahaya = map(analogRead(LDR), 1023, 0, 0, 100);

  if (isnan(suhu) || isnan(lembap)) {
    Serial.println("E,sensor");
  } else {
    // Satu baris = satu paket: D,suhu,kelembapan,cahaya
    Serial.print("D,");
    Serial.print(suhu, 1);
    Serial.print(",");
    Serial.print(lembap, 1);
    Serial.print(",");
    Serial.println(cahaya);
  }
  delay(JEDA);
}
