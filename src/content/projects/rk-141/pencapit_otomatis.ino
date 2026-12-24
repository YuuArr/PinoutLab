// Mobil pencapit otomatis: ikuti garis, capit kaleng yang menghalangi,
// bawa sampai zona hitam (kelima sensor hitam), lalu lepaskan.
#include <ESP32Servo.h>

Servo capit;

const int ENA = 23, IN1 = 22, IN2 = 21;   // motor kiri
const int ENB = 4, IN3 = 19, IN4 = 18;    // motor kanan
const int SENSOR[5] = {32, 35, 34, 39, 36}; // S1 (kiri) .. S5 (kanan); 1 = hitam
const int TRIG = 13, ECHO = 14;
const int PIN_CAPIT = 27;

const int LAJU = 120;          // pelan supaya bisa berhenti tepat di depan kaleng
const int BELOK = 50;          // koreksi saat garis bergeser
const float JARAK_CAPIT = 5;   // cm: kaleng sudah di antara jepit capit
const int SUDUT_BUKA = 90;
const int SUDUT_TUTUP = 30;

bool membawa = false;   // sedang membawa kaleng?
bool selesai = false;

void motor(int en, int inA, int inB, int kecepatan) {
  digitalWrite(inA, kecepatan > 0 ? HIGH : LOW);
  digitalWrite(inB, kecepatan < 0 ? HIGH : LOW);
  ledcWrite(en, constrain(abs(kecepatan), 0, 255));
}

void jalan(int kiri, int kanan) {
  motor(ENA, IN1, IN2, kiri);
  motor(ENB, IN3, IN4, kanan);
}

float ukurJarak() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  unsigned long durasi = pulseIn(ECHO, HIGH, 30000);
  if (durasi == 0) return 400;
  return durasi / 58.0;
}

// Mengikuti garis: sensor tengah = lurus, garis di kiri = belok kiri, di kanan = belok kanan.
void ikutiGaris(int s[5]) {
  int kiri = s[0] + s[1];
  int kanan = s[3] + s[4];
  if (kiri > kanan) jalan(LAJU - BELOK, LAJU + BELOK);
  else if (kanan > kiri) jalan(LAJU + BELOK, LAJU - BELOK);
  else jalan(LAJU, LAJU);
}

void setup() {
  Serial.begin(115200);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  for (int i = 0; i < 5; i++) pinMode(SENSOR[i], INPUT);
  ledcAttach(ENA, 1000, 8);
  ledcAttach(ENB, 1000, 8);
  capit.attach(PIN_CAPIT);
  capit.write(SUDUT_BUKA);
  jalan(0, 0);
  Serial.println("Pencapit otomatis siap");
}

void loop() {
  if (selesai) return;

  int s[5];
  int hitam = 0;
  for (int i = 0; i < 5; i++) {
    s[i] = digitalRead(SENSOR[i]);
    hitam += s[i];
  }

  if (membawa && hitam == 5) {
    // Zona tujuan: berhenti, buka capit, lalu mundur menjauhi kaleng.
    jalan(0, 0);
    delay(300);
    capit.write(SUDUT_BUKA);
    delay(500);
    Serial.println("Sampai di zona. Kaleng dilepas");
    jalan(-LAJU, -LAJU);
    delay(400);
    jalan(0, 0);
    selesai = true;
    return;
  }

  if (!membawa && ukurJarak() <= JARAK_CAPIT) {
    jalan(0, 0);
    delay(300);
    capit.write(SUDUT_TUTUP);
    delay(500);   // tunggu servo menutup
    membawa = true;
    Serial.println("Kaleng dicapit");
    return;
  }

  ikutiGaris(s);
  delay(20);
}
