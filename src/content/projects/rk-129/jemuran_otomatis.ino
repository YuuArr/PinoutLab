// Jemuran otomatis: sensor hujan dan servo atap di ESP32
#include <ESP32Servo.h>

const int HUJAN_DO = 26;
const int HUJAN_AO = 35;
const int PIN_SERVO = 13;
const int TERBUKA = 0;
const int TERTUTUP = 120;
const unsigned long TUNGGU_KERING = 5000;

Servo atap;
bool tertutup = false;
unsigned long terakhirBasah = 0;

void setup() {
  Serial.begin(115200);
  pinMode(HUJAN_DO, INPUT);
  atap.attach(PIN_SERVO);
  atap.write(TERBUKA);
  Serial.println("Jemuran dijemur, atap terbuka");
}

void loop() {
  bool basah = digitalRead(HUJAN_DO) == LOW;   // DO aktif LOW saat pelat basah
  int bacaan = analogRead(HUJAN_AO);
  if (basah) terakhirBasah = millis();

  if (basah && !tertutup) {
    tertutup = true;
    atap.write(TERTUTUP);
    Serial.printf("Hujan! (AO %d) Atap ditutup\n", bacaan);
  } else if (!basah && tertutup && millis() - terakhirBasah > TUNGGU_KERING) {
    tertutup = false;
    atap.write(TERBUKA);
    Serial.println("Sudah kering 5 detik, atap dibuka lagi");
  }
  delay(100);
}
