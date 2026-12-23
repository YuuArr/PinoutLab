const int TOMBOL_A = 18;
const int TOMBOL_B = 5;
const int LED_A = 23;
const int LED_B = 22;
const int BUZZER = 19;

void umumkan(int led, const char* nama) {
  digitalWrite(led, HIGH);
  digitalWrite(BUZZER, HIGH);
  delay(300);
  digitalWrite(BUZZER, LOW);
  Serial.print("Pemain ");
  Serial.print(nama);
  Serial.println(" paling cepat!");
  delay(3000);
  digitalWrite(led, LOW);
  Serial.println("Siap untuk soal berikutnya.");
}

void setup() {
  Serial.begin(115200);
  pinMode(TOMBOL_A, INPUT_PULLUP);
  pinMode(TOMBOL_B, INPUT_PULLUP);
  pinMode(LED_A, OUTPUT);
  pinMode(LED_B, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  Serial.println("Kuis siap. Tekan tombol secepatnya!");
}

void loop() {
  if (digitalRead(TOMBOL_A) == LOW) {
    umumkan(LED_A, "A");
  } else if (digitalRead(TOMBOL_B) == LOW) {
    umumkan(LED_B, "B");
  }
}
