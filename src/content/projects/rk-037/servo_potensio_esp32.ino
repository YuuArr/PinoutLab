#include <ESP32Servo.h>

const int POT = 34;
const int PIN_SERVO = 13;

Servo servo;
int sudutTerakhir = -1;

void setup() {
  Serial.begin(115200);
  servo.setPeriodHertz(50);
  servo.attach(PIN_SERVO, 500, 2400);
}

void loop() {
  int nilai = analogRead(POT);
  int sudut = map(nilai, 0, 4095, 0, 180);
  servo.write(sudut);
  if (sudut != sudutTerakhir) {
    Serial.printf("Pot: %d  Sudut: %d\n", nilai, sudut);
    sudutTerakhir = sudut;
  }
  delay(50);
}
