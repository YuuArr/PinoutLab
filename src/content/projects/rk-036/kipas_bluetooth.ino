#include <BluetoothSerial.h>

BluetoothSerial bt;

const int ENA = 27;
const int IN1 = 26;
const int IN2 = 25;

void putar(int persen) {
  digitalWrite(IN1, persen > 0 ? HIGH : LOW);
  digitalWrite(IN2, LOW);
  ledcWrite(ENA, persen * 255 / 100);
  bt.print("Kecepatan ");
  bt.print(persen);
  bt.println("%");
}

void setup() {
  Serial.begin(115200);
  bt.begin("Kipas-Rangkai");
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  ledcAttach(ENA, 1000, 8);
  putar(0);
  Serial.println("Siap. Kirim 0, 1, 2, atau 3 dari HP");
}

void loop() {
  if (!bt.available()) return;
  char c = bt.read();
  if (c == '0' || c == 'S') putar(0);
  else if (c == '1') putar(40);
  else if (c == '2') putar(70);
  else if (c == '3' || c == 'F') putar(100);
}
