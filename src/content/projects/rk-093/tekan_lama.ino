const int LED = 4;
const int TOMBOL = 18;
const unsigned long TEKAN_LAMA = 1000;

bool nyala = false;
bool berkedip = false;
bool ditekan = false;
bool sudahLama = false;
unsigned long mulaiTekan = 0;

void setup() {
  Serial.begin(115200);
  pinMode(LED, OUTPUT);
  pinMode(TOMBOL, INPUT_PULLUP);
}

void loop() {
  bool sekarang = digitalRead(TOMBOL) == LOW;
  if (sekarang && !ditekan) {
    mulaiTekan = millis();
    sudahLama = false;
  }
  if (sekarang && !sudahLama && millis() - mulaiTekan >= TEKAN_LAMA) {
    sudahLama = true;
    berkedip = !berkedip;
    Serial.println(berkedip ? "Tekan lama: mode kedip" : "Tekan lama: mode biasa");
  }
  if (!sekarang && ditekan && !sudahLama) {
    nyala = !nyala;
    Serial.println(nyala ? "Tekan singkat: lampu menyala" : "Tekan singkat: lampu padam");
  }
  ditekan = sekarang;

  if (berkedip) {
    digitalWrite(LED, (millis() / 300) % 2 ? HIGH : LOW);
  } else {
    digitalWrite(LED, nyala ? HIGH : LOW);
  }
  delay(20);
}
