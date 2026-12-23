#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <UniversalTelegramBot.h>

const char* WIFI_NAMA = "WiFi_Rumah";
const char* WIFI_SANDI = "sandi123";
#define BOT_TOKEN "TOKEN_BOT_ANDA"
#define CHAT_ID "123456789"

const int TOMBOL = 18;
const int BUZZER = 19;

WiFiClientSecure klien;
UniversalTelegramBot bot(BOT_TOKEN, klien);
int tamu = 0;

void setup() {
  Serial.begin(115200);
  pinMode(TOMBOL, INPUT_PULLUP);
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
  if (digitalRead(TOMBOL) == HIGH) return;

  tamu++;
  digitalWrite(BUZZER, HIGH);
  delay(300);
  digitalWrite(BUZZER, LOW);
  bot.sendMessage(CHAT_ID, "Ding dong! Ada tamu ke-" + String(tamu) + " di depan pintu.", "");
  Serial.println("Notifikasi terkirim");
  while (digitalRead(TOMBOL) == LOW) delay(10);
  delay(2000);
}
