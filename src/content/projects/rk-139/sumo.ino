// Robot sumo: cari lawan dengan HC-SR04, dorong sekuat tenaga,
// dan mundur saat sensor garis melihat garis tepi putih ring.
const int ENA = 23, IN1 = 22, IN2 = 21;   // motor kiri
const int ENB = 4, IN3 = 19, IN4 = 18;    // motor kanan
const int SENSOR[5] = {32, 35, 34, 39, 36}; // S1 (kiri) .. S5 (kanan); 1 = lantai hitam
const int TRIG = 13, ECHO = 14;

const int SERANG = 255;     // dorong penuh
const int CARI = 90;        // kecepatan berputar saat mencari lawan
const int TAHAN = 1500;     // ms tetap mendorong setelah lawan hilang dari pandangan
const int JARAK_LAWAN = 70; // cm: lebih dekat dari ini = lawan terlihat

unsigned long terakhirLihat = 0;   // kapan lawan terakhir terlihat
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

// Ada sensor yang melihat putih (garis tepi ring)?
bool diTepi() {
  for (int i = 0; i < 5; i++) {
    if (digitalRead(SENSOR[i]) == LOW) return true;
  }
  return false;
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
  jalan(0, 0);
  Serial.println("Robot sumo siap. Mulai dalam 1 detik");
  delay(1000);
}

void loop() {
  if (diTepi()) {
    // Hampir keluar ring: mundur lalu berbalik.
    Serial.println("Garis tepi! Mundur");
    jalan(-200, -200);
    delay(300);
    jalan(180, -180);
    delay(300);
    return;
  }

  float jarak = ukurJarak();
  if (jarak < JARAK_LAWAN) terakhirLihat = millis();

  if (jarak < JARAK_LAWAN) {
    jalan(SERANG, SERANG);
    if (millis() >= cetakBerikut) {
      cetakBerikut = millis() + 500;
      Serial.print("Lawan terlihat ");
      Serial.print(jarak, 0);
      Serial.println(" cm: serang!");
    }
  } else if (terakhirLihat > 0 && millis() - terakhirLihat < TAHAN) {
    // Lawan yang menempel di depan terlalu dekat untuk diukur HC-SR04 (< 2 cm): terus dorong.
    jalan(SERANG, SERANG);
  } else {
    jalan(CARI, -CARI);   // berputar di tempat mencari lawan
  }
  delay(20);
}
