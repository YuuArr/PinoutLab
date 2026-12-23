const int TRIG = 3;
const int ECHO = 2;
const int TOMBOL = 7;

int tinggiSensor = 200;
bool adaOrang = false;
int tombolSebelumnya = HIGH;

long ukurJarak() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long durasi = pulseIn(ECHO, HIGH, 30000);
  return (durasi + 29) / 58;
}

void setup() {
  Serial.begin(9600);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(TOMBOL, INPUT_PULLUP);
  Serial.println("Kosongkan area di bawah sensor, lalu tekan tombol untuk kalibrasi.");
}

void loop() {
  long cm = ukurJarak();
  int tombol = digitalRead(TOMBOL);
  if (tombolSebelumnya == HIGH && tombol == LOW && cm > 0) {
    tinggiSensor = cm;
    Serial.print("Kalibrasi: sensor ");
    Serial.print(tinggiSensor);
    Serial.println(" cm dari lantai");
  }
  tombolSebelumnya = tombol;

  bool dekat = cm > 0 && cm < tinggiSensor - 20;
  if (dekat && !adaOrang) {
    Serial.print("Tinggi badan: ");
    Serial.print(tinggiSensor - cm);
    Serial.println(" cm");
  }
  adaOrang = dekat;
  delay(100);
}
