const int LED = 4;
const int TOMBOL = 18;

void setup() {
  Serial.begin(115200);
  pinMode(LED, OUTPUT);
  pinMode(TOMBOL, INPUT_PULLUP);
}

bool tadi = false;

void loop() {
  bool ditekan = digitalRead(TOMBOL) == LOW;
  digitalWrite(LED, ditekan ? HIGH : LOW);
  if (ditekan != tadi) {
    Serial.println(ditekan ? "Tombol ditekan" : "Tombol dilepas");
    tadi = ditekan;
  }
  delay(20);
}
