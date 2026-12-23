const int TOMBOL = 2;
const int LED = 13;

bool berjalan = false;
unsigned long mulai = 0;

bool ditekan() {
  if (digitalRead(TOMBOL) == HIGH) return false;
  delay(20);
  if (digitalRead(TOMBOL) == HIGH) return false;
  while (digitalRead(TOMBOL) == LOW) delay(5);
  return true;
}

void setup() {
  Serial.begin(9600);
  pinMode(TOMBOL, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  Serial.println("Tekan tombol untuk mulai.");
}

void loop() {
  if (!ditekan()) return;
  if (!berjalan) {
    mulai = millis();
    berjalan = true;
    digitalWrite(LED, HIGH);
    Serial.println("Mulai!");
  } else {
    unsigned long lama = millis() - mulai;
    berjalan = false;
    digitalWrite(LED, LOW);
    Serial.print("Waktu: ");
    Serial.print(lama / 1000.0, 2);
    Serial.println(" detik");
  }
}
