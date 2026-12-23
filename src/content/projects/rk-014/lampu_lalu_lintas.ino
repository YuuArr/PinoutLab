const int MERAH = 13;
const int KUNING = 11;
const int HIJAU = 9;

void nyalakan(int merah, int kuning, int hijau) {
  digitalWrite(MERAH, merah);
  digitalWrite(KUNING, kuning);
  digitalWrite(HIJAU, hijau);
}

void setup() {
  Serial.begin(9600);
  pinMode(MERAH, OUTPUT);
  pinMode(KUNING, OUTPUT);
  pinMode(HIJAU, OUTPUT);
}

void loop() {
  nyalakan(HIGH, LOW, LOW);
  Serial.println("MERAH: berhenti");
  delay(3000);
  nyalakan(LOW, LOW, HIGH);
  Serial.println("HIJAU: jalan");
  delay(3000);
  nyalakan(LOW, HIGH, LOW);
  Serial.println("KUNING: hati-hati");
  delay(1000);
}
