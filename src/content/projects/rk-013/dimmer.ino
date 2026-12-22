const int POT = A0;
const int LED = 9;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int nilai = analogRead(POT);
  int terang = nilai / 4;
  analogWrite(LED, terang);
  Serial.println(nilai);
  delay(50);
}
