// Penghindar rintangan dengan sensor yang menoleh: servo memutar HC-SR04 ke kiri dan kanan,
// lalu mobil berbelok ke sisi yang lebih lega.
#include <ESP32Servo.h>

const int ENA = 23, IN1 = 22, IN2 = 21;   // motor kiri
const int ENB = 4, IN3 = 19, IN4 = 18;    // motor kanan
const int TRIG = 13, ECHO = 14;
const int PIN_SERVO = 27;

const int LAJU = 170;
const int JARAK_AMAN = 30;   // cm: lebih dekat dari ini = rintangan
const int JARAK_LEGA = 70;   // cm: arah baru dianggap lega bila sejauh ini kosong

Servo kepala;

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

// Menoleh ke sudut tertentu (0 = kanan, 90 = depan, 180 = kiri) lalu mengukur.
float lihat(int sudut) {
  kepala.write(sudut);
  delay(350);   // tunggu servo sampai
  return ukurJarak();
}

// Putar di tempat (arah 1 = kanan, -1 = kiri) sampai depan benar-benar lega
// (lebih dari JARAK_LEGA), paling lama 2 detik.
void putarSampaiLega(int arah) {
  jalan(arah * 130, -arah * 130);
  unsigned long mulai = millis();
  delay(250);
  while (ukurJarak() < JARAK_LEGA && millis() - mulai < 2000) delay(20);
  jalan(0, 0);
}

void setup() {
  Serial.begin(115200);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  ledcAttach(ENA, 1000, 8);
  ledcAttach(ENB, 1000, 8);
  kepala.attach(PIN_SERVO);
  kepala.write(90);
  delay(300);
  Serial.println("Penghindar rintangan + servo siap");
}

void loop() {
  float depan = ukurJarak();
  if (depan >= JARAK_AMAN) {
    jalan(LAJU, LAJU);
    delay(40);
    return;
  }

  jalan(0, 0);
  float kanan = lihat(10);
  float kiri = lihat(170);
  kepala.write(90);
  Serial.print("Depan ");
  Serial.print(depan, 0);
  Serial.print(" cm, kiri ");
  Serial.print(kiri, 0);
  Serial.print(" cm, kanan ");
  Serial.print(kanan, 0);
  Serial.println(kiri > kanan ? " cm: belok kiri" : " cm: belok kanan");

  jalan(-150, -150);
  delay(250);
  putarSampaiLega(kiri > kanan ? -1 : 1);
}
