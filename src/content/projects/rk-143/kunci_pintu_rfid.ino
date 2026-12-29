// Kunci pintu RFID di ESP32: relay membuka kunci 3 detik untuk kartu terdaftar
#include <SPI.h>
#include <MFRC522.h>

const int PIN_SS = 5;
const int PIN_RST = 22;
const int PIN_RELAY = 26;   // relay aktif HIGH
const int PIN_BUZZER = 25;
const unsigned long LAMA_BUKA = 3000;

MFRC522 rfid(PIN_SS, PIN_RST);

const byte KARTU_A[4] = {0x7A, 0x3F, 0x21, 0xC4};
const byte KARTU_B[4] = {0x93, 0x5E, 0x0B, 0x1D};

bool pintuTerbuka = false;
unsigned long waktuBuka = 0;

bool cocok(const byte *uid) {
  for (byte i = 0; i < 4; i++) {
    if (rfid.uid.uidByte[i] != uid[i]) return false;
  }
  return true;
}

void bukaPintu() {
  digitalWrite(PIN_RELAY, HIGH);
  pintuTerbuka = true;
  waktuBuka = millis();
  tone(PIN_BUZZER, 1800, 120);
  Serial.println("Pintu terbuka");
}

void tolak() {
  tone(PIN_BUZZER, 300, 600);
  Serial.println("Akses ditolak");
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_RELAY, OUTPUT);
  digitalWrite(PIN_RELAY, LOW);
  SPI.begin();               // SCK 18, MISO 19, MOSI 23
  rfid.PCD_Init();
  Serial.println("Kunci pintu siap");
}

void loop() {
  // Kunci lagi setelah 3 detik tanpa menghentikan loop.
  if (pintuTerbuka && millis() - waktuBuka >= LAMA_BUKA) {
    digitalWrite(PIN_RELAY, LOW);
    pintuTerbuka = false;
    Serial.println("Pintu terkunci");
  }

  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;

  Serial.print("Kartu:");
  for (byte i = 0; i < rfid.uid.size; i++) {
    Serial.printf(" %02X", rfid.uid.uidByte[i]);
  }
  Serial.println();

  if (rfid.uid.size == 4 && (cocok(KARTU_A) || cocok(KARTU_B))) bukaPintu();
  else tolak();

  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
}
