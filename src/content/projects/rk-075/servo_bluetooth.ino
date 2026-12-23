#include <BluetoothSerial.h>
#include <ESP32Servo.h>

const int PIN_SERVO = 13;

BluetoothSerial SerialBT;
Servo servo;

void setup() {
  SerialBT.begin("Servo-ESP32");
  servo.setPeriodHertz(50);
  servo.attach(PIN_SERVO, 500, 2400);
  servo.write(90);
  SerialBT.println("Kirim sudut 0 sampai 180");
}

void loop() {
  if (SerialBT.available()) {
    String teks = SerialBT.readStringUntil('\n');
    teks.trim();
    if (teks.length() == 0) return;
    int sudut = constrain(teks.toInt(), 0, 180);
    servo.write(sudut);
    SerialBT.printf("Servo ke %d derajat\n", sudut);
  }
}
