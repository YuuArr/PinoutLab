#include <BluetoothSerial.h>

const int LED = 4;
const int TITIK = 150;

BluetoothSerial SerialBT;

const char* KODE[26] = {
  ".-", "-...", "-.-.", "-..", ".", "..-.", "--.", "....", "..", ".---", "-.-", ".-..", "--",
  "-.", "---", ".--.", "--.-", ".-.", "...", "-", "..-", "...-", ".--", "-..-", "-.--", "--.."
};

void kirimHuruf(char c) {
  if (c >= 'a' && c <= 'z') c = c - 'a' + 'A';
  if (c == ' ') {
    delay(TITIK * 4);
    return;
  }
  if (c < 'A' || c > 'Z') return;
  const char* kode = KODE[c - 'A'];
  for (int i = 0; kode[i] != '\0'; i++) {
    digitalWrite(LED, HIGH);
    delay(kode[i] == '.' ? TITIK : TITIK * 3);
    digitalWrite(LED, LOW);
    delay(TITIK);
  }
  delay(TITIK * 2);
}

void setup() {
  pinMode(LED, OUTPUT);
  SerialBT.begin("Morse-ESP32");
}

void loop() {
  if (SerialBT.available()) {
    String teks = SerialBT.readStringUntil('\n');
    teks.trim();
    SerialBT.println("Mengirim: " + teks);
    for (int i = 0; i < teks.length(); i++) {
      kirimHuruf(teks[i]);
    }
    SerialBT.println("Selesai");
  }
  delay(20);
}
