const int MERAH = 23;
const int KUNING = 22;
const int HIJAU = 21;
const int BUZZER = 19;
const int TOMBOL = 18;

void lampu(int merah, int kuning, int hijau) {
  digitalWrite(MERAH, merah);
  digitalWrite(KUNING, kuning);
  digitalWrite(HIJAU, hijau);
}

void setup() {
  Serial.begin(115200);
  pinMode(MERAH, OUTPUT);
  pinMode(KUNING, OUTPUT);
  pinMode(HIJAU, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  pinMode(TOMBOL, INPUT_PULLUP);
  lampu(LOW, LOW, HIGH);
  Serial.println("Lampu hijau. Tekan tombol untuk menyeberang.");
}

void loop() {
  if (digitalRead(TOMBOL) == HIGH) return;

  Serial.println("Permintaan menyeberang diterima");
  delay(1000);
  lampu(LOW, HIGH, LOW);
  delay(2000);
  lampu(HIGH, LOW, LOW);
  Serial.println("Kendaraan berhenti. Silakan menyeberang.");
  for (int i = 0; i < 10; i++) {
    digitalWrite(BUZZER, HIGH);
    delay(100);
    digitalWrite(BUZZER, LOW);
    delay(400);
  }
  lampu(LOW, LOW, HIGH);
  Serial.println("Lampu hijau lagi.");
}
