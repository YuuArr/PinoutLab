const int LED = 13;
const int BUZZER = 8;
const int TITIK = 150;

const char* KODE[] = {
  ".-", "-...", "-.-.", "-..", ".", "..-.", "--.", "....", "..", ".---",
  "-.-", ".-..", "--", "-.", "---", ".--.", "--.-", ".-.", "...", "-",
  "..-", "...-", ".--", "-..-", "-.--", "--.."
};

void bunyi(int lama) {
  digitalWrite(LED, HIGH);
  digitalWrite(BUZZER, HIGH);
  delay(lama);
  digitalWrite(LED, LOW);
  digitalWrite(BUZZER, LOW);
  delay(TITIK);
}

void kirimHuruf(char c) {
  if (c >= 'a' && c <= 'z') c = c - 'a' + 'A';
  if (c == ' ') {
    delay(TITIK * 4);
    return;
  }
  if (c < 'A' || c > 'Z') return;
  const char* kode = KODE[c - 'A'];
  Serial.print(c);
  Serial.print(" ");
  Serial.println(kode);
  for (int i = 0; kode[i] != '\0'; i++) {
    bunyi(kode[i] == '.' ? TITIK : TITIK * 3);
  }
  delay(TITIK * 2);
}

void kirimKata(const char* kata) {
  for (int i = 0; kata[i] != '\0'; i++) {
    kirimHuruf(kata[i]);
  }
}

void setup() {
  Serial.begin(9600);
  pinMode(LED, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  kirimKata("SOS");
  Serial.println("Ketik kata di Serial Monitor lalu tekan Enter");
}

void loop() {
  if (Serial.available()) {
    kirimHuruf(Serial.read());
  }
}
