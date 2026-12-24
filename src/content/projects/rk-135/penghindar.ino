// Mobil penghindar rintangan: maju, berhenti saat ada benda dekat, mundur, lalu berputar.
const int ENA = 23, IN1 = 22, IN2 = 21;   // motor kiri
const int ENB = 4, IN3 = 19, IN4 = 18;    // motor kanan
const int TRIG = 13, ECHO = 14;

const int LAJU = 170;
const int JARAK_AMAN = 30;   // cm: lebih dekat dari ini = rintangan
const int JARAK_LEGA = 70;   // cm: arah baru dianggap lega bila sejauh ini kosong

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
  if (durasi == 0) return 400;   // tidak ada pantulan: anggap jauh
  return durasi / 58.0;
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
  Serial.println("Penghindar rintangan siap");
}

void loop() {
  float jarak = ukurJarak();
  if (jarak < JARAK_AMAN) {
    Serial.print("Rintangan ");
    Serial.print(jarak, 0);
    Serial.println(" cm: mundur lalu putar kanan");
    jalan(0, 0);
    delay(150);
    jalan(-150, -150);   // mundur sedikit
    delay(350);
    putarSampaiLega(1);
  } else {
    jalan(LAJU, LAJU);
  }
  delay(40);
}
