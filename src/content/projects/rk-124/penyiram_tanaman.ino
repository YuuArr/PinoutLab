// Penyiram tanaman otomatis: sensor kelembapan tanah dan relay pompa di Arduino Uno
const int SENSOR = A0;
const int POMPA = 7;
const int LED_KERING = 4;
const int KERING = 40;   // di bawah 40% pompa menyala
const int CUKUP = 60;    // di atas 60% pompa mati
const unsigned long BATAS_SIRAM = 15000;

bool menyiram = false;
unsigned long mulaiSiram = 0;

int bacaKelembapan() {
  int mentah = analogRead(SENSOR);
  // Tanah kering = angka besar (± 1023), tanah basah = angka kecil (± 300).
  int persen = map(mentah, 1023, 300, 0, 100);
  return constrain(persen, 0, 100);
}

void setup() {
  Serial.begin(9600);
  pinMode(POMPA, OUTPUT);
  pinMode(LED_KERING, OUTPUT);
  digitalWrite(POMPA, LOW);
}

void loop() {
  int lembap = bacaKelembapan();
  if (!menyiram && lembap < KERING) {
    menyiram = true;
    mulaiSiram = millis();
    Serial.println("Tanah kering, pompa menyala");
  } else if (menyiram && lembap > CUKUP) {
    menyiram = false;
    Serial.println("Tanah cukup basah, pompa mati");
  } else if (menyiram && millis() - mulaiSiram > BATAS_SIRAM) {
    menyiram = false;
    Serial.println("Pompa terlalu lama menyala, periksa air atau sensor!");
  }
  digitalWrite(POMPA, menyiram ? HIGH : LOW);
  digitalWrite(LED_KERING, lembap < KERING ? HIGH : LOW);

  Serial.print("Kelembapan tanah: ");
  Serial.print(lembap);
  Serial.println(" %");
  delay(500);
}
