// Line follower PID: posisi garis dihitung dari 5 sensor, lalu dikoreksi halus.
const int ENA = 23, IN1 = 22, IN2 = 21;   // motor kiri
const int ENB = 4, IN3 = 19, IN4 = 18;    // motor kanan
const int SENSOR[5] = {32, 35, 34, 39, 36}; // S1 (kiri) .. S5 (kanan)
const int BOBOT[5] = {-2, -1, 0, 1, 2};

const int LAJU = 150;
const float KP = 40;    // seberapa keras membelok untuk tiap satuan error
const float KD = 160;   // meredam goyangan: melawan perubahan error yang cepat

float errorLalu = 0;
unsigned long cetakBerikut = 0;

void motor(int en, int inA, int inB, int kecepatan) {
  kecepatan = constrain(kecepatan, -255, 255);
  digitalWrite(inA, kecepatan > 0 ? HIGH : LOW);
  digitalWrite(inB, kecepatan < 0 ? HIGH : LOW);
  ledcWrite(en, abs(kecepatan));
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
  Serial.println("Line follower PID siap");
}

void loop() {
  int jumlah = 0, total = 0;
  for (int i = 0; i < 5; i++) {
    if (digitalRead(SENSOR[i])) {
      total += BOBOT[i];
      jumlah++;
    }
  }

  float error;
  if (jumlah == 0) {
    // Garis hilang: anggap garis jauh di sisi terakhir dia terlihat.
    error = errorLalu < 0 ? -3 : 3;
  } else {
    error = (float)total / jumlah;   // -2 (kiri) .. 2 (kanan)
  }

  float koreksi = KP * error + KD * (error - errorLalu);
  errorLalu = error;

  // Error negatif = garis di kiri: roda kiri diperlambat, roda kanan dipercepat.
  motor(ENA, IN1, IN2, LAJU + koreksi);
  motor(ENB, IN3, IN4, LAJU - koreksi);

  if (millis() >= cetakBerikut) {
    cetakBerikut = millis() + 500;
    Serial.print("Error: ");
    Serial.print(error);
    Serial.print("  koreksi: ");
    Serial.println(koreksi);
  }
  delay(5);
}
