#include <BluetoothSerial.h>

const int POT = 34;

BluetoothSerial SerialBT;

void setup() {
  SerialBT.begin("Potensio-ESP32");
}

void loop() {
  if (SerialBT.available()) {
    char c = SerialBT.read();
    if (c == 'p') {
      int nilai = analogRead(POT);
      int persen = map(nilai, 0, 4095, 0, 100);
      SerialBT.printf("Potensiometer: %d%% (nilai %d)\n", persen, nilai);
    }
  }
  delay(20);
}
