const int TRIG = 23;
const int ECHO = 18;
const int LED = 4;
const int BATAS_CM = 50;

int jumlah = 0;
bool adaOrang = false;

long bacaJarak() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long durasi = pulseIn(ECHO, HIGH, 30000);
  return (durasi + 29) / 58;
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(LED, OUTPUT);
  Serial.println("Penghitung pengunjung siap");
}

void loop() {
  long cm = bacaJarak();
  bool dekat = cm > 0 && cm < BATAS_CM;
  if (dekat && !adaOrang) {
    jumlah++;
    Serial.printf("Pengunjung ke-%d (jarak %ld cm)\n", jumlah, cm);
  }
  adaOrang = dekat;
  digitalWrite(LED, dekat ? HIGH : LOW);
  delay(100);
}
