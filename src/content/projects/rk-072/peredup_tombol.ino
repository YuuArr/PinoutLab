const int TOMBOL_TURUN = 4;
const int TOMBOL_NAIK = 2;
const int LAMPU = 9;
const int TINGKAT_MAKS = 5;

int tingkat = 0;
int turunSebelumnya = HIGH;
int naikSebelumnya = HIGH;

void tampilkan() {
  analogWrite(LAMPU, tingkat * 255 / TINGKAT_MAKS);
  Serial.print("Terang: ");
  Serial.print(tingkat);
  Serial.print("/");
  Serial.println(TINGKAT_MAKS);
}

void setup() {
  Serial.begin(9600);
  pinMode(TOMBOL_TURUN, INPUT_PULLUP);
  pinMode(TOMBOL_NAIK, INPUT_PULLUP);
  pinMode(LAMPU, OUTPUT);
  tampilkan();
}

void loop() {
  int turun = digitalRead(TOMBOL_TURUN);
  int naik = digitalRead(TOMBOL_NAIK);
  if (naikSebelumnya == HIGH && naik == LOW && tingkat < TINGKAT_MAKS) {
    tingkat++;
    tampilkan();
  }
  if (turunSebelumnya == HIGH && turun == LOW && tingkat > 0) {
    tingkat--;
    tampilkan();
  }
  turunSebelumnya = turun;
  naikSebelumnya = naik;
  delay(20);
}
