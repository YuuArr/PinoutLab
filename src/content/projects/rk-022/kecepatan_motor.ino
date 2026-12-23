const int POT = A0;
const int ENA = 10;
const int IN1 = 9;
const int IN2 = 8;

int persenTerakhir = -1;

void setup() {
  Serial.begin(9600);
  pinMode(ENA, OUTPUT);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
}

void loop() {
  int nilai = analogRead(POT);
  int kecepatan = map(nilai, 0, 1023, 0, 255);
  analogWrite(ENA, kecepatan);
  int persen = map(kecepatan, 0, 255, 0, 100);
  if (persen != persenTerakhir) {
    Serial.print("Kecepatan: ");
    Serial.print(persen);
    Serial.println("%");
    persenTerakhir = persen;
  }
  delay(50);
}
