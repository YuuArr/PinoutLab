const int POT = A0;
const int LED[] = {13, 11, 9, 7};
const int JUMLAH = 4;

int levelTerakhir = -1;

void setup() {
  Serial.begin(9600);
  for (int i = 0; i < JUMLAH; i++) {
    pinMode(LED[i], OUTPUT);
  }
}

void loop() {
  int nilai = analogRead(POT);
  int level = map(nilai, 0, 1024, 0, JUMLAH + 1);
  for (int i = 0; i < JUMLAH; i++) {
    digitalWrite(LED[i], i < level ? HIGH : LOW);
  }
  if (level != levelTerakhir) {
    Serial.print("Level ");
    Serial.print(level);
    Serial.print(" dari ");
    Serial.println(JUMLAH);
    levelTerakhir = level;
  }
  delay(50);
}
