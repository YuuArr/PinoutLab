const int MERAH = 23;
const int BIRU = 22;
const int BUZZER = 19;
const int TOMBOL_A = 18;
const int TOMBOL_B = 5;
const int MENANG = 5;

int skorA = 0;
int skorB = 0;
int aSebelum = HIGH;
int bSebelum = HIGH;

void bunyi(int kali) {
  for (int i = 0; i < kali; i++) {
    digitalWrite(BUZZER, HIGH);
    delay(100);
    digitalWrite(BUZZER, LOW);
    delay(100);
  }
}

void tampilkan() {
  Serial.printf("Merah %d - %d Biru\n", skorA, skorB);
  digitalWrite(MERAH, skorA > skorB ? HIGH : LOW);
  digitalWrite(BIRU, skorB > skorA ? HIGH : LOW);
}

void cekMenang() {
  if (skorA >= MENANG || skorB >= MENANG) {
    Serial.println(skorA >= MENANG ? "Tim merah menang!" : "Tim biru menang!");
    bunyi(3);
    skorA = 0;
    skorB = 0;
    Serial.println("Permainan baru");
    tampilkan();
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(MERAH, OUTPUT);
  pinMode(BIRU, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  pinMode(TOMBOL_A, INPUT_PULLUP);
  pinMode(TOMBOL_B, INPUT_PULLUP);
  tampilkan();
}

void loop() {
  int a = digitalRead(TOMBOL_A);
  int b = digitalRead(TOMBOL_B);
  if (aSebelum == HIGH && a == LOW) {
    skorA++;
    bunyi(1);
    tampilkan();
    cekMenang();
  }
  if (bSebelum == HIGH && b == LOW) {
    skorB++;
    bunyi(1);
    tampilkan();
    cekMenang();
  }
  aSebelum = a;
  bSebelum = b;
  delay(20);
}
