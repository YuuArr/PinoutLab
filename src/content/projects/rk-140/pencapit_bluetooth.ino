// Mobil pencapit lewat Bluetooth: F/B/L/R/S untuk bergerak,
// C untuk menutup capit dan O untuk membukanya.
#include <BluetoothSerial.h>
#include <ESP32Servo.h>

BluetoothSerial bt;
Servo capit;

const int ENA = 23, IN1 = 22, IN2 = 21;   // motor kiri
const int ENB = 4, IN3 = 19, IN4 = 18;    // motor kanan
const int PIN_CAPIT = 27;

const int LAJU = 150;        // lebih pelan dari RK-137 supaya mudah berhenti di depan kaleng
const int SUDUT_BUKA = 90;   // capit terbuka lebar
const int SUDUT_TUTUP = 30;  // capit menjepit kaleng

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
  bt.begin("Pencapit-Rangkai");
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
  ledcAttach(ENA, 1000, 8);
  ledcAttach(ENB, 1000, 8);
  capit.attach(PIN_CAPIT);
  capit.write(SUDUT_BUKA);
  jalan(0, 0);
  Serial.println("Siap. Sambungkan HP ke Pencapit-Rangkai");
}

void loop() {
  if (!bt.available()) return;
  char c = bt.read();
  if (c == 'F') jalan(LAJU, LAJU);
  else if (c == 'B') jalan(-LAJU, -LAJU);
  else if (c == 'L') jalan(-LAJU * 2 / 3, LAJU * 2 / 3);
  else if (c == 'R') jalan(LAJU * 2 / 3, -LAJU * 2 / 3);
  else if (c == 'S') jalan(0, 0);
  else if (c == 'C') {
    capit.write(SUDUT_TUTUP);
    bt.println("Capit tutup");
    return;
  } else if (c == 'O') {
    capit.write(SUDUT_BUKA);
    bt.println("Capit buka");
    return;
  } else return;
  bt.print("Perintah ");
  bt.println(c);
}
