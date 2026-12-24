// Jam alarm: RTC DS3231, TM1637, tombol, dan buzzer di ESP32
#include <Wire.h>
#include <RTClib.h>
#include <TM1637Display.h>

const int CLK = 18;
const int DIO = 19;
const int BUZZER = 27;
const int TOMBOL = 4;
const int ALARM_JAM = 6;
const int ALARM_MENIT = 0;

RTC_DS3231 rtc;
TM1637Display layar(CLK, DIO);
bool berbunyi = false;
int menitTerakhir = -1;

void setup() {
  Serial.begin(115200);
  pinMode(BUZZER, OUTPUT);
  pinMode(TOMBOL, INPUT_PULLUP);
  layar.setBrightness(4);
  if (!rtc.begin()) {
    Serial.println("RTC tidak ditemukan");
    return;
  }
  // Untuk mencoba alarm: jam diatur 55 detik sebelum pukul 06:00.
  rtc.adjust(DateTime(2026, 1, 1, 5, 59, 5));
  Serial.printf("Alarm diatur pukul %02d:%02d\n", ALARM_JAM, ALARM_MENIT);
}

void loop() {
  DateTime n = rtc.now();
  // Titik dua berkedip setiap detik.
  uint8_t titik = n.second() % 2 == 0 ? 0b01000000 : 0;
  layar.showNumberDecEx(n.hour() * 100 + n.minute(), titik, true);

  if (n.hour() == ALARM_JAM && n.minute() == ALARM_MENIT && menitTerakhir != n.minute()) {
    menitTerakhir = n.minute();
    berbunyi = true;
    Serial.println("Bangun! Tekan tombol untuk mematikan alarm.");
  }
  if (berbunyi && digitalRead(TOMBOL) == LOW) {
    berbunyi = false;
    Serial.println("Alarm dimatikan");
  }
  if (berbunyi) {
    digitalWrite(BUZZER, millis() % 400 < 200 ? HIGH : LOW);
  } else {
    digitalWrite(BUZZER, LOW);
  }
  delay(20);
}
