#include <Servo.h>

const int TOMBOL_A = 4;
const int TOMBOL_B = 2;
const int LED = 13;
const int PIN_SERVO = A0;
const char SANDI[] = "ABBA";
const int PANJANG = 4;

Servo kunci;
char masukan[PANJANG];
int posisi = 0;

char bacaTombol() {
  if (digitalRead(TOMBOL_A) == LOW) return 'A';
  if (digitalRead(TOMBOL_B) == LOW) return 'B';
  return 0;
}

void kedip(int kali) {
  for (int i = 0; i < kali; i++) {
    digitalWrite(LED, HIGH);
    delay(150);
    digitalWrite(LED, LOW);
    delay(150);
  }
}

void setup() {
  Serial.begin(9600);
  pinMode(TOMBOL_A, INPUT_PULLUP);
  pinMode(TOMBOL_B, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  kunci.attach(PIN_SERVO);
  kunci.write(0);
  Serial.println("Masukkan sandi 4 tombol (A atau B)");
}

void loop() {
  char t = bacaTombol();
  if (t == 0) return;
  masukan[posisi] = t;
  posisi++;
  Serial.print(t);
  while (bacaTombol() != 0) delay(10);
  delay(50);
  if (posisi < PANJANG) return;

  posisi = 0;
  bool cocok = true;
  for (int i = 0; i < PANJANG; i++) {
    if (masukan[i] != SANDI[i]) cocok = false;
  }
  if (cocok) {
    Serial.println("  benar, pintu terbuka");
    digitalWrite(LED, HIGH);
    kunci.write(90);
    delay(3000);
    kunci.write(0);
    digitalWrite(LED, LOW);
    Serial.println("Pintu terkunci lagi");
  } else {
    Serial.println("  salah, coba lagi");
    kedip(3);
  }
}
