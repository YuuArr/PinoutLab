#include <BluetoothSerial.h>

const int MERAH = 23;
const int KUNING = 22;
const int HIJAU = 21;
const int BUZZER = 19;
const int TOMBOL = 18;

BluetoothSerial SerialBT;
int sebelumnya = HIGH;

void tampilkan(int pin) {
  digitalWrite(MERAH, pin == MERAH ? HIGH : LOW);
  digitalWrite(KUNING, pin == KUNING ? HIGH : LOW);
  digitalWrite(HIJAU, pin == HIJAU ? HIGH : LOW);
}

void setup() {
  pinMode(MERAH, OUTPUT);
  pinMode(KUNING, OUTPUT);
  pinMode(HIJAU, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  pinMode(TOMBOL, INPUT_PULLUP);
  SerialBT.begin("Bel-Pintu");
}

void loop() {
  int sekarang = digitalRead(TOMBOL);
  if (sebelumnya == HIGH && sekarang == LOW) {
    SerialBT.println("Ada tamu! Balas m (masuk), t (tunggu), atau p (pergi)");
    tampilkan(-1);
    for (int i = 0; i < 2; i++) {
      digitalWrite(BUZZER, HIGH);
      delay(150);
      digitalWrite(BUZZER, LOW);
      delay(100);
    }
  }
  sebelumnya = sekarang;

  if (SerialBT.available()) {
    char c = SerialBT.read();
    if (c == 'm') tampilkan(HIJAU);
    else if (c == 't') tampilkan(KUNING);
    else if (c == 'p') tampilkan(MERAH);
  }
  delay(20);
}
