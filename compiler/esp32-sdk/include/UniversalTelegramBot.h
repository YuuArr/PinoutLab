// UniversalTelegramBot tiruan: pesan dikirim ke/diterima dari Telegram virtual di simulator.
// Token bot tidak pernah dipakai atau dikirim ke mana pun.
#pragma once
#include "Arduino.h"
#include "WiFi.h"

#define TELEGRAM_CERTIFICATE_ROOT ""
#define HANDLE_MESSAGES 1

struct telegramMessage {
  String text;
  String chat_id;
  String chat_title;
  String from_id;
  String from_name;
  String date;
  String type;
  int message_id = 0;
};

class UniversalTelegramBot {
 public:
  static const int MAX_MESSAGES = 8;
  UniversalTelegramBot(const String& token, Client& client) { (void)token; (void)client; }
  bool sendMessage(const String& chat_id, const String& text, const String& parse_mode = "") {
    (void)parse_mode;
    return rk_tg_send(chat_id.c_str(), chat_id.length(), text.c_str(), text.length()) != 0;
  }
  bool sendChatAction(const String&, const String&) { return true; }
  int getUpdates(long offset);
  telegramMessage messages[MAX_MESSAGES];
  long last_message_received = 0;
};
