const int LED = 13;
const int TOMBOL = 2;
const unsigned long BATAS_MS = 3000;

void tungguDilepas() {
  while (digitalRead(TOMBOL) == LOW) delay(10);
}

void setup() {
  Serial.begin(9600);
  pinMode(LED, OUTPUT);
  pinMode(TOMBOL, INPUT_PULLUP);
  randomSeed(analogRead(A5));
  Serial.println("Tekan tombol secepatnya saat LED menyala!");
}

void loop() {
  delay(random(1000, 4000));
  if (digitalRead(TOMBOL) == LOW) {
    Serial.println("Curang! Lepaskan tombol dulu.");
    tungguDilepas();
    return;
  }
  digitalWrite(LED, HIGH);
  unsigned long mulai = millis();
  while (digitalRead(TOMBOL) == HIGH && millis() - mulai < BATAS_MS) {
  }
  unsigned long waktu = millis() - mulai;
  digitalWrite(LED, LOW);
  if (waktu >= BATAS_MS) {
    Serial.println("Terlalu lama. Coba lagi.");
  } else {
    Serial.print("Waktu reaksi: ");
    Serial.print(waktu);
    Serial.println(" ms");
  }
  tungguDilepas();
}
