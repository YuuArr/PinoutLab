// Board 1 (Arduino Uno): keypad dan LCD sebagai panel kendali. Perintah dikirim ke ESP32 lewat Serial.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <Keypad.h>

const byte BARIS = 4;
const byte KOLOM = 4;
char tombol[BARIS][KOLOM] = {
  {'1', '2', '3', 'A'},
  {'4', '5', '6', 'B'},
  {'7', '8', '9', 'C'},
  {'*', '0', '#', 'D'}
};
byte pinBaris[BARIS] = {9, 8, 7, 6};
byte pinKolom[KOLOM] = {5, 4, 3, 2};

Keypad keypad = Keypad(makeKeymap(tombol), pinBaris, pinKolom, BARIS, KOLOM);
LiquidCrystal_I2C lcd(0x27, 16, 2);

String balasan = "";

void setup() {
  Serial.begin(9600);
  lcd.init();
  lcd.backlight();
  lcd.print("A/B relay 0-3 LED");
}

void kirim(const char* perintah) {
  // Satu perintah per baris. ESP32 membalas dengan baris "OK ...".
  Serial.println(perintah);
  lcd.setCursor(0, 1);
  lcd.print("> ");
  lcd.print(perintah);
  lcd.print("            ");
}

void loop() {
  char k = keypad.getKey();
  if (k == 'A') kirim("RELAY 1");
  else if (k == 'B') kirim("RELAY 0");
  else if (k >= '0' && k <= '3') {
    char p[] = "LED 0";
    p[4] = k;
    kirim(p);
  }

  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\r') continue;
    if (c == '\n') {
      lcd.setCursor(0, 1);
      lcd.print(balasan);
      lcd.print("                ");
      balasan = "";
    } else {
      balasan += c;
    }
  }
}
