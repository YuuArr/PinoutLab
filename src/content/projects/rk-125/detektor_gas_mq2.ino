// Detektor gas dan asap MQ-2 dengan alarm buzzer di Arduino Uno
const int GAS_AO = A0;
const int LED_AMAN = 5;
const int LED_BAHAYA = 6;
const int BUZZER = 12;
const int AMBANG = 400;   // nilai analog di atas ini dianggap bahaya

void setup() {
  Serial.begin(9600);
  pinMode(LED_AMAN, OUTPUT);
  pinMode(LED_BAHAYA, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  Serial.println("Pemanasan sensor...");
  delay(2000);   // MQ-2 asli butuh 1-2 menit; di simulator cukup 2 detik
  Serial.println("Siap");
}

void loop() {
  int kadar = analogRead(GAS_AO);
  bool bahaya = kadar > AMBANG;

  digitalWrite(LED_AMAN, bahaya ? LOW : HIGH);
  digitalWrite(LED_BAHAYA, bahaya ? HIGH : LOW);
  if (bahaya) {
    digitalWrite(BUZZER, HIGH);
    delay(150);
    digitalWrite(BUZZER, LOW);
    delay(150);
  } else {
    digitalWrite(BUZZER, LOW);
    delay(300);
  }

  Serial.print("Kadar gas: ");
  Serial.print(kadar);
  Serial.println(bahaya ? "  BAHAYA!" : "  aman");
}
