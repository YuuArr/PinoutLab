// Jam digital: RTC DS3231 dan OLED 0.96" di Arduino Uno
#include <Wire.h>
#include <RTClib.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const int LEBAR = 128;
const int TINGGI = 64;
Adafruit_SSD1306 oled(LEBAR, TINGGI, &Wire, -1);
RTC_DS3231 rtc;
const char* HARI[7] = {"Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"};

void setup() {
  Serial.begin(9600);
  if (!oled.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println("OLED tidak ditemukan");
    while (true) {}
  }
  if (!rtc.begin()) {
    Serial.println("RTC tidak ditemukan");
    while (true) {}
  }
  if (rtc.lostPower()) {
    Serial.println("RTC kehilangan daya, jam diatur ulang");
    rtc.adjust(DateTime(F(__DATE__), F(__TIME__)));
  }
}

void duaAngka(int n) {
  if (n < 10) oled.print('0');
  oled.print(n);
}

void loop() {
  DateTime n = rtc.now();
  oled.clearDisplay();
  oled.setTextColor(SSD1306_WHITE);
  oled.setTextSize(1);
  oled.setCursor(0, 0);
  oled.print(HARI[n.dayOfTheWeek()]);
  oled.setCursor(92, 0);
  oled.print(rtc.getTemperature(), 0);
  oled.print((char)247);
  oled.print('C');
  oled.drawLine(0, 11, 127, 11, SSD1306_WHITE);

  oled.setTextSize(2);
  oled.setCursor(16, 24);
  duaAngka(n.hour());
  oled.print(':');
  duaAngka(n.minute());
  oled.print(':');
  duaAngka(n.second());

  oled.setTextSize(1);
  oled.setCursor(34, 52);
  duaAngka(n.day());
  oled.print('/');
  duaAngka(n.month());
  oled.print('/');
  oled.print(n.year());
  oled.display();

  Serial.println(n.timestamp());
  delay(1000);
}
