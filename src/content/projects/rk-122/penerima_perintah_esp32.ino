// Board 2 (ESP32): menerima perintah dari Uno lewat Serial2, mengatur relay dan LED RGB, lalu membalas.
const int RX2 = 16;
const int TX2 = 17;
const int RELAY = 26;
const int MERAH = 25;
const int HIJAU = 33;
const int BIRU = 32;

String baris = "";

void setup() {
  Serial.begin(115200);
  Serial2.begin(9600, SERIAL_8N1, RX2, TX2);
  pinMode(RELAY, OUTPUT);
  pinMode(MERAH, OUTPUT);
  pinMode(HIJAU, OUTPUT);
  pinMode(BIRU, OUTPUT);
}

void warna(int r, int g, int b) {
  digitalWrite(MERAH, r);
  digitalWrite(HIJAU, g);
  digitalWrite(BIRU, b);
}

void jalankan(String p) {
  Serial.println("Perintah: " + p);
  if (p == "RELAY 1") {
    digitalWrite(RELAY, HIGH);
    Serial2.println("OK relay nyala");
  } else if (p == "RELAY 0") {
    digitalWrite(RELAY, LOW);
    Serial2.println("OK relay mati");
  } else if (p == "LED 1") {
    warna(HIGH, LOW, LOW);
    Serial2.println("OK LED merah");
  } else if (p == "LED 2") {
    warna(LOW, HIGH, LOW);
    Serial2.println("OK LED hijau");
  } else if (p == "LED 3") {
    warna(LOW, LOW, HIGH);
    Serial2.println("OK LED biru");
  } else if (p == "LED 0") {
    warna(LOW, LOW, LOW);
    Serial2.println("OK LED mati");
  } else {
    Serial2.println("? tidak dikenal");
  }
}

void loop() {
  while (Serial2.available()) {
    char c = Serial2.read();
    if (c == '\r') continue;
    if (c == '\n') {
      jalankan(baris);
      baris = "";
    } else {
      baris += c;
    }
  }
}
