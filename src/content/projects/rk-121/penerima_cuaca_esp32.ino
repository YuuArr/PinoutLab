// Board 2 (ESP32): menerima data dari Uno lewat Serial2, menampilkannya di LCD dan mengirimnya lewat Bluetooth
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <BluetoothSerial.h>

const int RX2 = 16;
const int TX2 = 17;
const unsigned long BATAS_DIAM = 5000;

LiquidCrystal_I2C lcd(0x27, 16, 2);
BluetoothSerial bt;

String baris = "";
unsigned long dataTerakhir = 0;
bool diam = false;

void setup() {
  Serial.begin(115200);
  Serial2.begin(9600, SERIAL_8N1, RX2, TX2);
  lcd.init();
  lcd.backlight();
  bt.begin("Cuaca-Gabungan");
  lcd.print("Menunggu Uno...");
}

void olah(String p) {
  if (!p.startsWith("D,")) {
    lcd.setCursor(0, 0);
    lcd.print("Uno: sensor gagal");
    return;
  }
  int a = p.indexOf(',', 2);
  int b = p.indexOf(',', a + 1);
  float suhu = p.substring(2, a).toFloat();
  float lembap = p.substring(a + 1, b).toFloat();
  int cahaya = p.substring(b + 1).toInt();

  lcd.setCursor(0, 0);
  lcd.print("Suhu ");
  lcd.print(suhu, 1);
  lcd.print(" C     ");
  lcd.setCursor(0, 1);
  lcd.print("RH ");
  lcd.print(lembap, 0);
  lcd.print("% cahaya ");
  lcd.print(cahaya);
  lcd.print("% ");

  bt.printf("Suhu %.1f C, RH %.0f %%, cahaya %d %%\n", suhu, lembap, cahaya);
  Serial.println("Diterima: " + p);
}

void loop() {
  while (Serial2.available()) {
    char c = Serial2.read();
    if (c == '\r') continue;
    if (c == '\n') {
      olah(baris);
      baris = "";
      dataTerakhir = millis();
      diam = false;
    } else {
      baris += c;
    }
  }
  if (!diam && millis() - dataTerakhir > BATAS_DIAM) {
    diam = true;
    lcd.clear();
    lcd.print("Uno tidak kirim");
    lcd.setCursor(0, 1);
    lcd.print("data. Cek kabel");
  }
}
