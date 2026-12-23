#include <BluetoothSerial.h>
#include <ESP32Servo.h>

const int PIN_SERVO = 13;
const String SANDI = "1234";
const int BATAS_SALAH = 3;

BluetoothSerial SerialBT;
Servo kunci;
int salah = 0;
bool terbuka = false;

void setup() {
  SerialBT.begin("Kunci-ESP32");
  kunci.setPeriodHertz(50);
  kunci.attach(PIN_SERVO, 500, 2400);
  kunci.write(0);
}

void loop() {
  if (!SerialBT.available()) return;
  String teks = SerialBT.readStringUntil('\n');
  teks.trim();
  if (salah >= BATAS_SALAH) {
    SerialBT.println("Terkunci. Tekan tombol EN di ESP32 untuk mengulang.");
    return;
  }
  if (teks == SANDI) {
    terbuka = !terbuka;
    salah = 0;
    kunci.write(terbuka ? 90 : 0);
    SerialBT.println(terbuka ? "Pintu terbuka" : "Pintu dikunci");
  } else {
    salah++;
    SerialBT.printf("Sandi salah (%d/%d)\n", salah, BATAS_SALAH);
  }
}
