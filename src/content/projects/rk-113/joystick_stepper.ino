// Joystick mengendalikan motor stepper 28BYJ-48 lewat driver ULN2003
const int IN[4] = {8, 9, 10, 11};
const int JOY_X = A0;
const int TOMBOL = 2;
const int MATI = 60;
const long LANGKAH_PUTARAN = 4096;

// Setengah langkah: bit 3 = IN1, bit 0 = IN4
const byte URUTAN[8] = {0x8, 0xC, 0x4, 0x6, 0x2, 0x3, 0x1, 0x9};

long posisi = 0;
unsigned long terakhirCetak = 0;

void tulisKumparan(byte pola) {
  for (int i = 0; i < 4; i++) {
    digitalWrite(IN[i], (pola >> (3 - i)) & 1);
  }
}

void langkah(int arah) {
  posisi += arah;
  int fase = ((posisi % 8) + 8) % 8;
  tulisKumparan(URUTAN[fase]);
}

void lepas() {
  tulisKumparan(0);
}

void pulang() {
  Serial.println("Kembali ke 0 derajat");
  while (posisi != 0) {
    langkah(posisi > 0 ? -1 : 1);
    delay(2);
  }
  lepas();
}

void setup() {
  Serial.begin(9600);
  for (int i = 0; i < 4; i++) pinMode(IN[i], OUTPUT);
  pinMode(TOMBOL, INPUT_PULLUP);
}

void loop() {
  if (digitalRead(TOMBOL) == LOW) pulang();

  int x = analogRead(JOY_X) - 512;
  if (abs(x) < MATI) {
    lepas();
  } else {
    langkah(x > 0 ? 1 : -1);
    delay(map(abs(x), MATI, 512, 20, 2));
  }

  if (millis() - terakhirCetak >= 500) {
    terakhirCetak = millis();
    Serial.print("Sudut: ");
    Serial.println(posisi * 360.0 / LANGKAH_PUTARAN, 1);
  }
}
