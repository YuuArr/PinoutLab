#include <BluetoothSerial.h>

const int TRIG = 23;
const int ECHO = 18;
const int LED = 4;
const int DEKAT_CM = 20;

BluetoothSerial SerialBT;
bool otomatis = false;
unsigned long terakhirKirim = 0;

long bacaJarak() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long durasi = pulseIn(ECHO, HIGH, 30000);
  return (durasi + 29) / 58;
}

void kirimJarak(long cm) {
  if (cm == 0) {
    SerialBT.println("Tidak ada pantulan");
  } else {
    SerialBT.printf("Jarak: %ld cm\n", cm);
  }
}

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(LED, OUTPUT);
  SerialBT.begin("Meteran-ESP32");
}

void loop() {
  long cm = bacaJarak();
  digitalWrite(LED, cm > 0 && cm < DEKAT_CM ? HIGH : LOW);

  if (SerialBT.available()) {
    char c = SerialBT.read();
    if (c == 'j') kirimJarak(cm);
    if (c == 'a') {
      otomatis = !otomatis;
      SerialBT.println(otomatis ? "Mode otomatis: nyala" : "Mode otomatis: mati");
    }
  }
  if (otomatis && millis() - terakhirKirim >= 1000) {
    terakhirKirim = millis();
    kirimJarak(cm);
  }
  delay(50);
}
