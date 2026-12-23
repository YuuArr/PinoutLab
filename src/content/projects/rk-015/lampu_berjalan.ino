const int LED[] = {13, 11, 9, 7, 5};
const int JUMLAH = 5;
const int JEDA = 150;

void setup() {
  for (int i = 0; i < JUMLAH; i++) {
    pinMode(LED[i], OUTPUT);
  }
}

void loop() {
  for (int i = 0; i < JUMLAH; i++) {
    digitalWrite(LED[i], HIGH);
    delay(JEDA);
    digitalWrite(LED[i], LOW);
  }
  for (int i = JUMLAH - 2; i > 0; i--) {
    digitalWrite(LED[i], HIGH);
    delay(JEDA);
    digitalWrite(LED[i], LOW);
  }
}
