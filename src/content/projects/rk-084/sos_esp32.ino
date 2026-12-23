const int LED = 4;
const int TITIK = 200;

void kedip(int lama) {
  digitalWrite(LED, HIGH);
  delay(lama);
  digitalWrite(LED, LOW);
  delay(TITIK);
}

void huruf(char c) {
  for (int i = 0; i < 3; i++) {
    kedip(c == 'S' ? TITIK : TITIK * 3);
  }
  delay(TITIK * 2);
}

void setup() {
  Serial.begin(115200);
  pinMode(LED, OUTPUT);
}

void loop() {
  huruf('S');
  huruf('O');
  huruf('S');
  Serial.println("SOS terkirim");
  delay(TITIK * 4);
}
