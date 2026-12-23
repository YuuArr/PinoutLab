const int TRIG = 11;
const int ECHO = 10;
const int BUZZER = 12;

long bacaJarak() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long durasi = pulseIn(ECHO, HIGH, 30000);
  return (durasi + 29) / 58;
}

void setup() {
  Serial.begin(9600);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(BUZZER, OUTPUT);
}

void loop() {
  long cm = bacaJarak();
  Serial.print("Jarak: ");
  Serial.print(cm);
  Serial.println(" cm");
  if (cm <= 0 || cm > 100) {
    digitalWrite(BUZZER, LOW);
    delay(300);
  } else if (cm < 10) {
    digitalWrite(BUZZER, HIGH);
    delay(300);
  } else {
    digitalWrite(BUZZER, HIGH);
    delay(60);
    digitalWrite(BUZZER, LOW);
    delay(cm * 6);
  }
}
