const int TOMBOL = 2;
const int LED = 13;

bool menyala = false;
int sebelumnya = HIGH;
int jumlahTekan = 0;

void setup() {
  Serial.begin(9600);
  pinMode(TOMBOL, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  Serial.println("Tekan tombol untuk menyalakan atau mematikan LED");
}

void loop() {
  int sekarang = digitalRead(TOMBOL);
  if (sebelumnya == HIGH && sekarang == LOW) {
    menyala = !menyala;
    jumlahTekan++;
    digitalWrite(LED, menyala ? HIGH : LOW);
    Serial.print("Tekanan ke-");
    Serial.print(jumlahTekan);
    Serial.println(menyala ? ": LED NYALA" : ": LED MATI");
    delay(50);
  }
  sebelumnya = sekarang;
}
