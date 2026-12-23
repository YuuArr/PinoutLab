const int TRIG = 3;
const int ECHO = 2;
const int HIJAU = 13;
const int KUNING = 11;
const int MERAH = 9;
const int DEKAT_CM = 20;
const int SEDANG_CM = 50;

long ukurJarak() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long durasi = pulseIn(ECHO, HIGH, 30000);
  return durasi / 58;
}

void setup() {
  Serial.begin(9600);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(HIJAU, OUTPUT);
  pinMode(KUNING, OUTPUT);
  pinMode(MERAH, OUTPUT);
}

void loop() {
  long cm = ukurJarak();
  bool jauh = cm == 0 || cm > SEDANG_CM;
  digitalWrite(HIJAU, jauh ? HIGH : LOW);
  digitalWrite(KUNING, !jauh && cm > DEKAT_CM ? HIGH : LOW);
  digitalWrite(MERAH, !jauh && cm <= DEKAT_CM ? HIGH : LOW);
  Serial.print("Jarak: ");
  Serial.print(cm);
  Serial.println(" cm");
  delay(200);
}
