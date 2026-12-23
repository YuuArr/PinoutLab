#include <BluetoothSerial.h>

const int TRIG = 23;
const int ECHO = 18;
const int LED = 4;
const int BUZZER = 19;
const int BATAS_CM = 30;

BluetoothSerial SerialBT;
bool siaga = true;
bool tadiDekat = false;

long bacaJarak() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long durasi = pulseIn(ECHO, HIGH, 30000);
  return (durasi + 29) / 58;
}

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(LED, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  SerialBT.begin("Alarm-ESP32");
}

void loop() {
  if (SerialBT.available()) {
    char c = SerialBT.read();
    if (c == '0') {
      siaga = false;
      SerialBT.println("Alarm dimatikan");
    }
    if (c == '1') {
      siaga = true;
      SerialBT.println("Alarm siaga");
    }
  }
  long cm = bacaJarak();
  bool dekat = siaga && cm > 0 && cm < BATAS_CM;
  if (dekat && !tadiDekat) {
    SerialBT.printf("Awas! Ada benda %ld cm dari sensor\n", cm);
  }
  tadiDekat = dekat;
  digitalWrite(LED, siaga ? HIGH : LOW);
  digitalWrite(BUZZER, dekat ? HIGH : LOW);
  delay(100);
}
