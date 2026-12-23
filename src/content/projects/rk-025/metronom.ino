const int POT = A0;
const int LED = 13;
const int BUZZER = 8;
const int KLIK_MS = 30;

int bpmTerakhir = 0;

void setup() {
  Serial.begin(9600);
  pinMode(LED, OUTPUT);
  pinMode(BUZZER, OUTPUT);
}

void loop() {
  int bpm = map(analogRead(POT), 0, 1023, 40, 200);
  if (abs(bpm - bpmTerakhir) >= 2) {
    Serial.print("Tempo: ");
    Serial.print(bpm);
    Serial.println(" BPM");
    bpmTerakhir = bpm;
  }
  long jedaMs = 60000L / bpm;
  digitalWrite(LED, HIGH);
  digitalWrite(BUZZER, HIGH);
  delay(KLIK_MS);
  digitalWrite(LED, LOW);
  digitalWrite(BUZZER, LOW);
  delay(jedaMs - KLIK_MS);
}
