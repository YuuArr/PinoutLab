#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <UniversalTelegramBot.h>

const char* WIFI_NAMA = "WiFi_Rumah";
const char* WIFI_SANDI = "sandi123";
#define BOT_TOKEN "TOKEN_BOT_ANDA"

const int TRIG = 23;
const int ECHO = 18;
const int LED = 4;
const int BATAS_CM = 50;

WiFiClientSecure klien;
UniversalTelegramBot bot(BOT_TOKEN, klien);

long bacaJarak() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long durasi = pulseIn(ECHO, HIGH, 30000);
  return (durasi + 29) / 58;
}

void balas(String chat, String perintah) {
  long cm = bacaJarak();
  if (perintah == "/jarak") {
    if (cm == 0) {
      bot.sendMessage(chat, "Tidak ada pantulan.", "");
    } else {
      bot.sendMessage(chat, "Jarak saat ini: " + String(cm) + " cm", "");
    }
  } else if (perintah == "/ada") {
    bool ada = cm > 0 && cm < BATAS_CM;
    bot.sendMessage(chat, ada ? "Ada benda di depan sensor." : "Area depan sensor kosong.", "");
  } else {
    bot.sendMessage(chat, "Perintah: /jarak, /ada", "");
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(LED, OUTPUT);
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
  digitalWrite(LED, cm > 0 && cm < BATAS_CM ? HIGH : LOW);
  int baru = bot.getUpdates(bot.last_message_received + 1);
  for (int i = 0; i < baru; i++) {
    balas(bot.messages[i].chat_id, bot.messages[i].text);
  }
  delay(500);
}
