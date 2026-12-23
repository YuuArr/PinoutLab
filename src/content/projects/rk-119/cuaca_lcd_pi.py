# Stasiun cuaca Raspberry Pi: DHT22 dan LCD 16x2 I2C
import time

import adafruit_dht
import board
from RPLCD.i2c import CharLCD

JEDA = 2

lcd = CharLCD("PCF8574", 0x27, cols=16, rows=2)
sensor = adafruit_dht.DHT22(board.D4)
terendah = None
tertinggi = None

try:
    while True:
        try:
            suhu = sensor.temperature
            lembap = sensor.humidity
        except RuntimeError as galat:
            print("Gagal membaca DHT22:", galat)
            lcd.cursor_pos = (0, 0)
            lcd.write_string("Sensor gagal!   ")
            time.sleep(JEDA)
            continue

        terendah = suhu if terendah is None else min(terendah, suhu)
        tertinggi = suhu if tertinggi is None else max(tertinggi, suhu)

        lcd.cursor_pos = (0, 0)
        lcd.write_string("Suhu %5.1f\u00b0C   " % suhu)
        lcd.cursor_pos = (1, 0)
        lcd.write_string("RH %3.0f%% %2.0f-%2.0f  " % (lembap, terendah, tertinggi))
        print("Suhu %.1f C, kelembapan %.0f %%" % (suhu, lembap))
        time.sleep(JEDA)
finally:
    lcd.close(clear=True)
