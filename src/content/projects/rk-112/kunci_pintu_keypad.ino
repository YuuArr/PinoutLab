// Kunci pintu dengan keypad 4x4, LCD, dan relay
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

const int RELAY = 10;
const char SANDI[] = "1234";
const int PANJANG = 4;
const int BATAS_SALAH = 3;
const unsigned long BUKA_MS = 5000;
const unsigned long KUNCI_MS = 10000;

char masukan[PANJANG];
int jumlah = 0;
int salah = 0;

void layar(const char* atas, const char* bawah) {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print(atas);
  lcd.setCursor(0, 1);
  lcd.print(bawah);
}

void siap() {
  jumlah = 0;
  layar("Masukkan sandi", "lalu tekan #");
}

void setup() {
  Serial.begin(9600);
  pinMode(RELAY, OUTPUT);
  digitalWrite(RELAY, LOW);
  lcd.init();
  lcd.backlight();
  siap();
}

bool sandiBenar() {
  if (jumlah != PANJANG) return false;
  for (int i = 0; i < PANJANG; i++) {
    if (masukan[i] != SANDI[i]) return false;
  }
  return true;
}

void periksa() {
  if (sandiBenar()) {
    salah = 0;
    Serial.println("Sandi benar, pintu dibuka");
    layar("Sandi benar", "Pintu terbuka");
    digitalWrite(RELAY, HIGH);
    delay(BUKA_MS);
    digitalWrite(RELAY, LOW);
  } else {
    salah++;
    Serial.print("Sandi salah ke-");
    Serial.println(salah);
    if (salah >= BATAS_SALAH) {
      layar("Terkunci!", "Tunggu 10 detik");
      delay(KUNCI_MS);
      salah = 0;
    } else {
      layar("Sandi salah", "Sisa coba: ");
      lcd.print(BATAS_SALAH - salah);
      delay(1500);
    }
  }
  siap();
}

void loop() {
  char k = keypad.getKey();
  if (!k) return;

  if (k == '#') {
    periksa();
  } else if (k == '*') {
    siap();
  } else if (k >= '0' && k <= '9' && jumlah < PANJANG) {
    if (jumlah == 0) layar("Sandi:", "");
    masukan[jumlah] = k;
    lcd.setCursor(7 + jumlah, 0);
    lcd.print('*');
    jumlah++;
  }
}
