#include <Servo.h>
Servo palang;
const int TRIG = 9, ECHO = 10;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  palang.attach(6);
}
void loop() {
  long cm = bacaJarak();
  if (cm > 0 && cm < 20) {
    palang.write(90);
    delay(3000);
  } else {
    palang.write(0);
  }
  delay(60);
}

long bacaJarak() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long durasi = pulseIn(ECHO, HIGH, 30000);
  return durasi * 0.0343 / 2;
}
