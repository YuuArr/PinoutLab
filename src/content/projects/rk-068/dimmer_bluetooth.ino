#include <BluetoothSerial.h>

BluetoothSerial bt;

const int LAMPU = 4;
const int FREKUENSI = 5000;
const int RESOLUSI = 8;

int level = 0;

void terapkan() {
  ledcWrite(LAMPU, level * 255 / 9);
  bt.print("Kecerahan: ");
  bt.print(level * 100 / 9);
  bt.println("%");
}

void setup() {
  Serial.begin(115200);
  bt.begin("Dimmer-Rangkai");
  ledcAttach(LAMPU, FREKUENSI, RESOLUSI);
  terapkan();
  Serial.println("Kirim angka 0-9, + atau - dari HP");
}

void loop() {
  if (!bt.available()) return;
  char c = bt.read();
  if (c >= '0' && c <= '9') level = c - '0';
  else if (c == '+' || c == 'F') level = min(level + 1, 9);
  else if (c == '-' || c == 'B') level = max(level - 1, 0);
  else return;
  terapkan();
}
