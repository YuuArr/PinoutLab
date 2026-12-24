// Mobil line follower 5 sensor: garis hitam di lantai putih.
const int ENA = 23, IN1 = 22, IN2 = 21;   // motor kiri (OUT1/OUT2)
const int ENB = 4, IN3 = 19, IN4 = 18;    // motor kanan (OUT3/OUT4)
const int SENSOR[5] = {32, 35, 34, 39, 36}; // S1 (paling kiri) .. S5 (paling kanan)

const int LAJU = 160;   // kecepatan lurus (0-255)
const int BELOK = 60;   // selisih kecepatan saat koreksi kecil

int arahTerakhir = 0;   // -1 = garis terakhir di kiri, 1 = di kanan
unsigned long cetakBerikut = 0;

// kecepatan -255..255, positif = maju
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
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
  ledcAttach(ENA, 1000, 8);
  ledcAttach(ENB, 1000, 8);
  for (int i = 0; i < 5; i++) pinMode(SENSOR[i], INPUT);
  Serial.println("Line follower siap");
}

void loop() {
  int s[5];
  for (int i = 0; i < 5; i++) s[i] = digitalRead(SENSOR[i]); // 1 = di atas garis hitam

  if (s[2] && !s[1] && !s[3]) {
    jalan(LAJU, LAJU);                       // garis di tengah: lurus
  } else if (s[1]) {
    jalan(LAJU - BELOK, LAJU + BELOK / 2);   // garis agak ke kiri: belok kiri pelan
    arahTerakhir = -1;
  } else if (s[3]) {
    jalan(LAJU + BELOK / 2, LAJU - BELOK);   // garis agak ke kanan: belok kanan pelan
    arahTerakhir = 1;
  } else if (s[0]) {
    jalan(0, LAJU + 40);                     // garis jauh di kiri: belok tajam
    arahTerakhir = -1;
  } else if (s[4]) {
    jalan(LAJU + 40, 0);
    arahTerakhir = 1;
  } else {
    // Garis hilang: putar ke arah garis terakhir terlihat sampai ketemu lagi.
    if (arahTerakhir < 0) jalan(-120, 140);
    else jalan(140, -120);
  }

  if (millis() >= cetakBerikut) {
    cetakBerikut = millis() + 500;
    Serial.print("Sensor: ");
    for (int i = 0; i < 5; i++) Serial.print(s[i]);
    Serial.println();
  }
}
