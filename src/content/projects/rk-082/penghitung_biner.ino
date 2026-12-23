const int TOMBOL = 2;
const int LED[4] = {7, 9, 11, 13};

int hitungan = 0;
int sebelumnya = HIGH;

void tampilkan() {
  for (int i = 0; i < 4; i++) {
    digitalWrite(LED[i], (hitungan >> i) & 1);
  }
  Serial.print("Hitungan: ");
  Serial.print(hitungan);
  Serial.print(" = biner ");
  for (int i = 3; i >= 0; i--) {
    Serial.print((hitungan >> i) & 1);
  }
  Serial.println();
}

void setup() {
  Serial.begin(9600);
  pinMode(TOMBOL, INPUT_PULLUP);
  for (int i = 0; i < 4; i++) {
    pinMode(LED[i], OUTPUT);
  }
  tampilkan();
}

void loop() {
  int sekarang = digitalRead(TOMBOL);
  if (sebelumnya == HIGH && sekarang == LOW) {
    hitungan = (hitungan + 1) % 16;
    tampilkan();
  }
  sebelumnya = sekarang;
  delay(20);
}
