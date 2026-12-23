const int MERAH = 13;
const int HIJAU = 11;

void atur(int merah, int hijau) {
  digitalWrite(MERAH, merah);
  digitalWrite(HIJAU, hijau);
}

void setup() {
  Serial.begin(9600);
  pinMode(MERAH, OUTPUT);
  pinMode(HIJAU, OUTPUT);
  Serial.println("Ketik: merah, hijau, semua, atau mati");
}

void loop() {
  if (!Serial.available()) return;
  String perintah = Serial.readStringUntil('\n');
  perintah.trim();
  perintah.toLowerCase();

  if (perintah == "merah") atur(HIGH, LOW);
  else if (perintah == "hijau") atur(LOW, HIGH);
  else if (perintah == "semua") atur(HIGH, HIGH);
  else if (perintah == "mati") atur(LOW, LOW);
  else {
    Serial.print("Perintah tidak dikenal: ");
    Serial.println(perintah);
    return;
  }
  Serial.print("OK: ");
  Serial.println(perintah);
}
