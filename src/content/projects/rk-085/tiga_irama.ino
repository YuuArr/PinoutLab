const int LED[3] = {23, 22, 21};
const unsigned long JEDA[3] = {1000, 500, 250};

unsigned long terakhir[3] = {0, 0, 0};
bool nyala[3] = {false, false, false};

void setup() {
  for (int i = 0; i < 3; i++) {
    pinMode(LED[i], OUTPUT);
  }
}

void loop() {
  unsigned long sekarang = millis();
  for (int i = 0; i < 3; i++) {
    if (sekarang - terakhir[i] >= JEDA[i]) {
      terakhir[i] = sekarang;
      nyala[i] = !nyala[i];
      digitalWrite(LED[i], nyala[i] ? HIGH : LOW);
    }
  }
  delay(5);
}
