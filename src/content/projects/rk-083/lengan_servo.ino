#include <Servo.h>

const int KIRI = 4;
const int KANAN = 2;
const int PIN_SERVO = A0;
const int LANGKAH = 2;

Servo lengan;
int sudut = 90;

void setup() {
  Serial.begin(9600);
  pinMode(KIRI, INPUT_PULLUP);
  pinMode(KANAN, INPUT_PULLUP);
  lengan.attach(PIN_SERVO);
  lengan.write(sudut);
}

void loop() {
  int sebelum = sudut;
  if (digitalRead(KIRI) == LOW) sudut += LANGKAH;
  if (digitalRead(KANAN) == LOW) sudut -= LANGKAH;
  sudut = constrain(sudut, 0, 180);
  if (sudut != sebelum) {
    lengan.write(sudut);
    Serial.print("Sudut: ");
    Serial.println(sudut);
  }
  delay(20);
}
