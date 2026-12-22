const int LED_LUAR = 8;

void setup() {
  pinMode(LED_LUAR, OUTPUT);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_LUAR, HIGH);
  digitalWrite(LED_BUILTIN, HIGH);
  delay(1000);
  digitalWrite(LED_LUAR, LOW);
  digitalWrite(LED_BUILTIN, LOW);
  delay(1000);
}
