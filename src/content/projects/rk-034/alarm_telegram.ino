#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <UniversalTelegramBot.h>

const char* WIFI_NAMA = "WiFi_Rumah";
const char* WIFI_SANDI = "sandi123";
#define BOT_TOKEN "TOKEN_BOT_ANDA"
#define CHAT_ID "123456789"

const int TRIG = 23;
const int ECHO = 18;
const int LED = 4;
const int BUZZER = 19;
const int BATAS_CM = 20;

WiFiClientSecure klien;
UniversalTelegramBot bot(BOT_TOKEN, klien);
bool sudahLapor = false;

long bacaJarak() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long durasi = pulseIn(ECHO, HIGH, 30000);
  return durasi / 58;
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(LED, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  WiFi.begin(WIFI_NAMA, WIFI_SANDI);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" WiFi tersambung");
  klien.setInsecure();
}

void loop() {
  long cm = bacaJarak();
  bool dekat = cm > 0 && cm < BATAS_CM;
  digitalWrite(LED, dekat ? HIGH : LOW);
  digitalWrite(BUZZER, dekat ? HIGH : LOW);
  if (dekat && !sudahLapor) {
    bot.sendMessage(CHAT_ID, "Awas! Ada benda " + String(cm) + " cm dari sensor.", "");
    sudahLapor = true;
  }
  if (!dekat) sudahLapor = false;
  delay(200);
}
