#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <UniversalTelegramBot.h>

const char* WIFI_NAMA = "WiFi_Rumah";
const char* WIFI_SANDI = "sandi123";
#define BOT_TOKEN "TOKEN_BOT_ANDA"

const int LAMPU = 4;

WiFiClientSecure klien;
UniversalTelegramBot bot(BOT_TOKEN, klien);

void balas(String chat, String perintah) {
  if (perintah == "/nyala") {
    digitalWrite(LAMPU, HIGH);
    bot.sendMessage(chat, "Lampu kamar menyala.", "");
  } else if (perintah == "/mati") {
    digitalWrite(LAMPU, LOW);
    bot.sendMessage(chat, "Lampu kamar mati.", "");
  } else if (perintah == "/status") {
    String keadaan = digitalRead(LAMPU) == HIGH ? "menyala" : "mati";
    bot.sendMessage(chat, "Lampu sedang " + keadaan + ".", "");
  } else {
    bot.sendMessage(chat, "Perintah: /nyala, /mati, /status", "");
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(LAMPU, OUTPUT);
  WiFi.begin(WIFI_NAMA, WIFI_SANDI);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" WiFi tersambung");
  klien.setInsecure();
}

void loop() {
  int baru = bot.getUpdates(bot.last_message_received + 1);
  for (int i = 0; i < baru; i++) {
    Serial.println("Pesan: " + bot.messages[i].text);
    balas(bot.messages[i].chat_id, bot.messages[i].text);
  }
  delay(500);
}
