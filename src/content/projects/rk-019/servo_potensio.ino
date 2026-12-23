#include <Servo.h>

const int POT = A0;
const int PIN_SERVO = 9;

Servo servo;
int sudutTerakhir = -1;

void setup() {
  Serial.begin(9600);
  servo.attach(PIN_SERVO);
}

void loop() {
  int nilai = analogRead(POT);
  int sudut = map(nilai, 0, 1023, 0, 180);
  servo.write(sudut);
  if (sudut != sudutTerakhir) {
    Serial.print("Pot: ");
    Serial.print(nilai);
    Serial.print("  Sudut: ");
    Serial.println(sudut);
    sudutTerakhir = sudut;
  }
  delay(50);
}
