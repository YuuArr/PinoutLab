const int TOMBOL = 2;
const int MERAH = 13;
const int HIJAU = 11;

int sebelumnya = HIGH;
int jumlahAngka = 0;
int jumlahGambar = 0;

void setup() {
  Serial.begin(9600);
  pinMode(TOMBOL, INPUT_PULLUP);
  pinMode(MERAH, OUTPUT);
  pinMode(HIJAU, OUTPUT);
  randomSeed(analogRead(A5));
  Serial.println("Tekan tombol untuk melempar koin");
}

void loop() {
  int sekarang = digitalRead(TOMBOL);
  if (sebelumnya == HIGH && sekarang == LOW) {
    for (int i = 0; i < 6; i++) {
      digitalWrite(MERAH, i % 2 == 0 ? HIGH : LOW);
      digitalWrite(HIJAU, i % 2 == 0 ? LOW : HIGH);
      delay(100);
    }
    bool angka = random(2) == 0;
    digitalWrite(MERAH, angka ? HIGH : LOW);
    digitalWrite(HIJAU, angka ? LOW : HIGH);
    if (angka) {
      jumlahAngka++;
      Serial.print("Angka");
    } else {
      jumlahGambar++;
      Serial.print("Gambar");
    }
    Serial.print(" (angka ");
    Serial.print(jumlahAngka);
    Serial.print(", gambar ");
    Serial.print(jumlahGambar);
    Serial.println(")");
  }
  sebelumnya = sekarang;
  delay(20);
}
