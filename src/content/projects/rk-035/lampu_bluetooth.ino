#include <BluetoothSerial.h>

BluetoothSerial bt;

const int MERAH = 23;
const int KUNING = 22;
const int HIJAU = 21;

void atur(int merah, int kuning, int hijau) {
  digitalWrite(MERAH, merah);
  digitalWrite(KUNING, kuning);
  digitalWrite(HIJAU, hijau);
}

void setup() {
  Serial.begin(115200);
  bt.begin("Lampu-Rangkai");
  pinMode(MERAH, OUTPUT);
  pinMode(KUNING, OUTPUT);
  pinMode(HIJAU, OUTPUT);
  Serial.println("Siap. Sambungkan HP ke Lampu-Rangkai");
}

void loop() {
  if (!bt.available()) return;
  char c = bt.read();
  if (c == '1' || c == 'L') atur(HIGH, LOW, LOW);
  else if (c == '2' || c == 'F') atur(LOW, HIGH, LOW);
  else if (c == '3' || c == 'R') atur(LOW, LOW, HIGH);
  else if (c == 'A' || c == 'B') atur(HIGH, HIGH, HIGH);
  else if (c == '0' || c == 'S') atur(LOW, LOW, LOW);
  else return;
  bt.print("Lampu: ");
  bt.println(c);
}
