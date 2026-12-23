const int LED = 4;
const int FREKUENSI = 5000;
const int RESOLUSI = 8;
const int JEDA = 4;

void setup() {
  ledcAttach(LED, FREKUENSI, RESOLUSI);
}

void loop() {
  for (int terang = 0; terang <= 255; terang++) {
    ledcWrite(LED, terang);
    delay(JEDA);
  }
  for (int terang = 255; terang >= 0; terang--) {
    ledcWrite(LED, terang);
    delay(JEDA);
  }
}
