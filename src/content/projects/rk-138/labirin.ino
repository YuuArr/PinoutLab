// Mobil penelusur labirin: selalu menempel dinding kiri (aturan tangan kiri)
// memakai dua HC-SR04, satu menghadap depan dan satu menghadap kiri.
const int ENA = 23, IN1 = 22, IN2 = 21;   // motor kiri
const int ENB = 4, IN3 = 19, IN4 = 18;    // motor kanan
const int TRIG_D = 13, ECHO_D = 14;       // sonar depan
const int TRIG_K = 25, ECHO_K = 26;       // sonar kiri

const int LAJU = 150;          // kecepatan lurus (0-255)
const int JARAK_KIRI = 11;     // cm: jarak ideal ke dinding kiri
const int CELAH_KIRI = 30;     // cm: lebih jauh dari ini = ada lorong di kiri
const int DINDING_DEPAN = 14;  // cm: lebih dekat dari ini = buntu di depan
const float KP = 2;            // penguat koreksi jarak kiri (P)
const float KD = 10;           // peredam goyangan (D): melihat perubahan jarak
const int PUTAR_90 = 300;      // ms untuk berputar 90° di tempat

bool menempel = true;   // sedang menempel dinding kiri?
int celah = 0;          // berapa kali berturut-turut kiri terbaca kosong
float kiriLalu = JARAK_KIRI;
unsigned long cetakBerikut = 0;

void motor(int en, int inA, int inB, int kecepatan) {
  digitalWrite(inA, kecepatan > 0 ? HIGH : LOW);
  digitalWrite(inB, kecepatan < 0 ? HIGH : LOW);
  ledcWrite(en, constrain(abs(kecepatan), 0, 255));
}

void jalan(int kiri, int kanan) {
  motor(ENA, IN1, IN2, kiri);
  motor(ENB, IN3, IN4, kanan);
}

float ukur(int trig, int echo) {
  digitalWrite(trig, LOW);
  delayMicroseconds(2);
  digitalWrite(trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  unsigned long durasi = pulseIn(echo, HIGH, 30000);
  if (durasi == 0) return 400;
  return durasi / 58.0;
}

// arah 1 = kanan, -1 = kiri
void putar90(int arah) {
  jalan(arah * LAJU, -arah * LAJU);
  delay(PUTAR_90);
  jalan(0, 0);
  delay(100);
}

void majuSebentar(int ms) {
  jalan(LAJU, LAJU);
  delay(ms);
}

void setup() {
  Serial.begin(115200);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
  pinMode(TRIG_D, OUTPUT);
  pinMode(ECHO_D, INPUT);
  pinMode(TRIG_K, OUTPUT);
  pinMode(ECHO_K, INPUT);
  ledcAttach(ENA, 1000, 8);
  ledcAttach(ENB, 1000, 8);
  jalan(0, 0);
  Serial.println("Penelusur labirin siap: menempel dinding kiri");
}

void loop() {
  float kiri = ukur(TRIG_K, ECHO_K);
  float depan = ukur(TRIG_D, ECHO_D);

  if (millis() >= cetakBerikut) {
    cetakBerikut = millis() + 500;
    Serial.print("Kiri ");
    Serial.print(kiri, 0);
    Serial.print(" cm, depan ");
    Serial.print(depan, 0);
    Serial.println(" cm");
  }

  if (kiri < CELAH_KIRI) menempel = true;
  celah = kiri > CELAH_KIRI ? celah + 1 : 0;

  if (menempel && celah >= 2) {
    // Dinding kiri habis: maju sampai badan di tengah celah, lalu belok kiri.
    majuSebentar(450);
    putar90(-1);
    menempel = false;   // jangan belok lagi sebelum menemukan dinding kiri yang baru
  } else if (depan < DINDING_DEPAN) {
    // Buntu di depan: belok ke kiri bila kiri terbuka, selain itu ke kanan.
    putar90(kiri > CELAH_KIRI ? -1 : 1);
  } else if (!menempel) {
    jalan(LAJU, LAJU);   // lurus sampai dinding kiri terlihat lagi
  } else {
    // Terlalu jauh dari dinding = belok kiri sedikit, terlalu dekat = belok kanan.
    // Ikuti dinding kiri dengan kendali PD.
    int koreksi = constrain((int)(KP * (kiri - JARAK_KIRI) + KD * (kiri - kiriLalu)), -50, 50);
    jalan(LAJU - koreksi, LAJU + koreksi);
  }
  if (kiri < CELAH_KIRI) kiriLalu = kiri;
  delay(30);
}
