const int PINTU = 2;
const int MATIKAN = 4;
const int BUZZER = 8;
const int LAMPU = 13;

bool alarm = false;

void setup() {
  Serial.begin(9600);
  pinMode(PINTU, INPUT_PULLUP);
  pinMode(MATIKAN, INPUT_PULLUP);
  pinMode(BUZZER, OUTPUT);
  pinMode(LAMPU, OUTPUT);
  Serial.println("Alarm siaga");
}

void loop() {
  if (!alarm && digitalRead(PINTU) == LOW) {
    alarm = true;
    Serial.println("Pintu dibuka! Alarm berbunyi");
  }
  if (alarm && digitalRead(MATIKAN) == LOW) {
    alarm = false;
    digitalWrite(BUZZER, LOW);
    digitalWrite(LAMPU, LOW);
    Serial.println("Alarm dimatikan");
  }
  if (alarm) {
    bool nyala = (millis() / 250) % 2 == 0;
    digitalWrite(BUZZER, nyala ? HIGH : LOW);
    digitalWrite(LAMPU, nyala ? HIGH : LOW);
  }
  delay(10);
}
