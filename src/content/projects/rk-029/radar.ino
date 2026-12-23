#include <Servo.h>

const int TRIG = 3;
const int ECHO = 2;
const int LED = 13;
const int PIN_SERVO = A0;
const int BATAS_CM = 30;

Servo radar;
int sudut = 0;
int langkah = 15;

long ukurJarak() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long durasi = pulseIn(ECHO, HIGH, 30000);
  return durasi / 58;
}

void setup() {
  Serial.begin(9600);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(LED, OUTPUT);
  radar.attach(PIN_SERVO);
}

void loop() {
  radar.write(sudut);
  delay(300);
  long cm = ukurJarak();
  bool ada = cm > 0 && cm < BATAS_CM;
  digitalWrite(LED, ada ? HIGH : LOW);
  Serial.print("Sudut ");
  Serial.print(sudut);
  Serial.print(": ");
  if (cm == 0) {
    Serial.println("tidak ada pantulan");
  } else {
    Serial.print(cm);
    Serial.println(" cm");
  }
  sudut += langkah;
  if (sudut >= 180 || sudut <= 0) langkah = -langkah;
}
