// Mobil remote Bluetooth: kirim F (maju), B (mundur), L (kiri), R (kanan), S (berhenti),
// atau angka 1-3 untuk kecepatan, dari aplikasi Serial Bluetooth Terminal di HP.
#include <BluetoothSerial.h>

BluetoothSerial bt;

const int ENA = 23, IN1 = 22, IN2 = 21;   // motor kiri
const int ENB = 4, IN3 = 19, IN4 = 18;    // motor kanan

int laju = 180;

void motor(int en, int inA, int inB, int kecepatan) {
  digitalWrite(inA, kecepatan > 0 ? HIGH : LOW);
  digitalWrite(inB, kecepatan < 0 ? HIGH : LOW);
  ledcWrite(en, constrain(abs(kecepatan), 0, 255));
}

void jalan(int kiri, int kanan) {
  motor(ENA, IN1, IN2, kiri);
  motor(ENB, IN3, IN4, kanan);
}

void setup() {
  Serial.begin(115200);
  bt.begin("Mobil-Rangkai");
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
  ledcAttach(ENA, 1000, 8);
  ledcAttach(ENB, 1000, 8);
  jalan(0, 0);
  Serial.println("Siap. Sambungkan HP ke Mobil-Rangkai");
}

void loop() {
  if (!bt.available()) return;
  char c = bt.read();
  if (c == 'F') jalan(laju, laju);
  else if (c == 'B') jalan(-laju, -laju);
  else if (c == 'L') jalan(-laju * 2 / 3, laju * 2 / 3);
  else if (c == 'R') jalan(laju * 2 / 3, -laju * 2 / 3);
  else if (c == 'S') jalan(0, 0);
  else if (c >= '1' && c <= '3') {
    laju = 120 + (c - '1') * 60;   // 120, 180, 240
    bt.print("Kecepatan ");
    bt.println(laju);
    return;
  } else return;
  bt.print("Perintah ");
  bt.println(c);
}
