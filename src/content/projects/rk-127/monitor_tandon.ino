// Monitor tandon air: sensor level air dan OLED di ESP32
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const int SENSOR = 34;      // ADC1, aman dipakai bersama Wi-Fi
const int LED_HABIS = 25;
const int PENUH = 2600;     // bacaan saat sensor terendam penuh (± 65% dari 4095)
Adafruit_SSD1306 oled(128, 64, &Wire, -1);

int bacaPersen() {
  long total = 0;
  for (int i = 0; i < 10; i++) {
    total += analogRead(SENSOR);
    delay(5);
  }
  int rata = total / 10;
  return constrain(map(rata, 0, PENUH, 0, 100), 0, 100);
}

void gambarTandon(int persen) {
  // Bingkai tandon 40x50 piksel, isi naik dari bawah.
  oled.drawRect(80, 10, 40, 50, SSD1306_WHITE);
  int tinggi = persen * 48 / 100;
  oled.fillRect(81, 59 - tinggi, 38, tinggi, SSD1306_WHITE);
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_HABIS, OUTPUT);
  if (!oled.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println("OLED tidak ditemukan");
    return;
  }
}

void loop() {
  int persen = bacaPersen();
  oled.clearDisplay();
  oled.setTextColor(SSD1306_WHITE);
  oled.setTextSize(1);
  oled.setCursor(0, 0);
  oled.print("Tandon air");
  oled.setTextSize(3);
  oled.setCursor(0, 22);
  oled.print(persen);
  oled.print('%');
  oled.setTextSize(1);
  oled.setCursor(0, 54);
  if (persen < 20) oled.print("HAMPIR HABIS");
  else if (persen > 90) oled.print("PENUH");
  else oled.print("normal");
  gambarTandon(persen);
  oled.display();

  digitalWrite(LED_HABIS, persen < 20 ? HIGH : LOW);
  Serial.printf("Level air: %d %%\n", persen);
  delay(500);
}
