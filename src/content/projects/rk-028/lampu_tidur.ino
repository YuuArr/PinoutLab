const int TOMBOL = 2;
const int LAMPU = 9;
const unsigned long LAMA_NYALA = 10000;
const unsigned long LAMA_REDUP = 3000;

bool menyala = false;
unsigned long mulai = 0;
int sebelumnya = HIGH;

void setup() {
  pinMode(TOMBOL, INPUT_PULLUP);
  pinMode(LAMPU, OUTPUT);
}

void loop() {
  int sekarang = digitalRead(TOMBOL);
  if (sebelumnya == HIGH && sekarang == LOW) {
    menyala = true;
    mulai = millis();
  }
  sebelumnya = sekarang;

  unsigned long lama = millis() - mulai;
  int terang = 0;
  if (menyala && lama < LAMA_NYALA) {
    terang = 255;
  } else if (menyala && lama < LAMA_NYALA + LAMA_REDUP) {
    terang = map(lama - LAMA_NYALA, 0, LAMA_REDUP, 255, 0);
  } else {
    menyala = false;
  }
  analogWrite(LAMPU, terang);
  delay(20);
}
