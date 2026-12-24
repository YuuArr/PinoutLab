// Termometer DS18B20 dengan tampilan TM1637 4 digit di Arduino Uno
#include <OneWire.h>
#include <DallasTemperature.h>
#include <TM1637Display.h>

const int PIN_SUHU = 2;
const int CLK = 3;
const int DIO = 4;

OneWire oneWire(PIN_SUHU);
DallasTemperature sensor(&oneWire);
TM1637Display layar(CLK, DIO);

// Huruf "C" untuk digit terakhir dan tanda "----" saat sensor putus.
const uint8_t HURUF_C = SEG_A | SEG_D | SEG_E | SEG_F;
const uint8_t STRIP[] = {SEG_G, SEG_G, SEG_G, SEG_G};

void setup() {
  Serial.begin(9600);
  sensor.begin();
  layar.setBrightness(5);
  Serial.print("Sensor ditemukan: ");
  Serial.println(sensor.getDeviceCount());
}

void loop() {
  sensor.requestTemperatures();
  float suhu = sensor.getTempCByIndex(0);
  if (suhu == DEVICE_DISCONNECTED_C) {
    layar.setSegments(STRIP);
    Serial.println("Sensor tidak terbaca");
  } else {
    // 3 digit pertama: suhu x10 dengan titik desimal, digit ke-4: huruf C.
    int puluhan = round(suhu * 10);
    layar.showNumberDecEx(puluhan, 0b01000000, false, 3, 0);
    uint8_t c[] = {HURUF_C};
    layar.setSegments(c, 1, 3);
    Serial.print("Suhu: ");
    Serial.print(suhu, 2);
    Serial.println(" C");
  }
  delay(1000);
}
