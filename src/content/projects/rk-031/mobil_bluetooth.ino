#include <BluetoothSerial.h>

BluetoothSerial bt;

const int IN1 = 25;
const int IN2 = 26;
const int IN3 = 27;
const int IN4 = 33;

void gerak(int a1, int a2, int b1, int b2) {
  digitalWrite(IN1, a1);
  digitalWrite(IN2, a2);
  digitalWrite(IN3, b1);
  digitalWrite(IN4, b2);
}

void setup() {
  Serial.begin(115200);
  bt.begin("Mobil-Rangkai");
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
  gerak(LOW, LOW, LOW, LOW);
  Serial.println("Siap. Sambungkan HP ke Mobil-Rangkai");
}

void loop() {
  if (bt.available()) {
    char c = bt.read();
    if (c == 'F') gerak(HIGH, LOW, HIGH, LOW);
    else if (c == 'B') gerak(LOW, HIGH, LOW, HIGH);
    else if (c == 'L') gerak(LOW, HIGH, HIGH, LOW);
    else if (c == 'R') gerak(HIGH, LOW, LOW, HIGH);
    else if (c == 'S') gerak(LOW, LOW, LOW, LOW);
    bt.print("OK ");
    bt.println(c);
  }
}
