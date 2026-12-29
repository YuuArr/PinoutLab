// Pembaca kartu RFID: kartu terdaftar menyalakan LED hijau, kartu asing LED merah
#include <SPI.h>
#include <MFRC522.h>

const int PIN_SS = 10;     // SDA modul RC522
const int PIN_RST = 9;
const int LED_HIJAU = 7;
const int LED_MERAH = 4;
const int BUZZER = 2;

MFRC522 rfid(PIN_SS, PIN_RST);

// UID kartu yang boleh masuk (4 byte). Ganti dengan UID kartu milikmu.
const byte JUMLAH_KARTU = 2;
const byte KARTU_TERDAFTAR[JUMLAH_KARTU][4] = {
  {0x7A, 0x3F, 0x21, 0xC4},   // Kartu A
  {0xE4, 0x12, 0x8A, 0x60}    // Gantungan kunci
};

bool uidSama(const byte *a, const byte *b) {
  for (byte i = 0; i < 4; i++) {
    if (a[i] != b[i]) return false;
  }
  return true;
}

bool kartuTerdaftar() {
  if (rfid.uid.size != 4) return false;
  for (byte k = 0; k < JUMLAH_KARTU; k++) {
    if (uidSama(rfid.uid.uidByte, KARTU_TERDAFTAR[k])) return true;
  }
  return false;
}

void cetakUid() {
  Serial.print("UID:");
  for (byte i = 0; i < rfid.uid.size; i++) {
    Serial.print(rfid.uid.uidByte[i] < 0x10 ? " 0" : " ");
    Serial.print(rfid.uid.uidByte[i], HEX);
  }
  Serial.println();
}

void aksesDiterima() {
  Serial.println("Akses diterima");
  digitalWrite(LED_HIJAU, HIGH);
  tone(BUZZER, 2000, 150);
  delay(1000);
  digitalWrite(LED_HIJAU, LOW);
}

void aksesDitolak() {
  Serial.println("Kartu tidak dikenal");
  for (int i = 0; i < 3; i++) {
    digitalWrite(LED_MERAH, HIGH);
    tone(BUZZER, 400, 150);
    delay(200);
    digitalWrite(LED_MERAH, LOW);
    delay(150);
  }
}

void setup() {
  Serial.begin(9600);
  pinMode(LED_HIJAU, OUTPUT);
  pinMode(LED_MERAH, OUTPUT);
  SPI.begin();
  rfid.PCD_Init();
  rfid.PCD_DumpVersionToSerial();
  Serial.println("Tempelkan kartu ke pembaca...");
}

void loop() {
  if (!rfid.PICC_IsNewCardPresent()) return;
  if (!rfid.PICC_ReadCardSerial()) return;

  cetakUid();
  if (kartuTerdaftar()) aksesDiterima();
  else aksesDitolak();

  rfid.PICC_HaltA();        // kartu diam sampai diangkat lalu ditempel lagi
  rfid.PCD_StopCrypto1();
}
