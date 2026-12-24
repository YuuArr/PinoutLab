# Termometer DS18B20 dengan tampilan TM1637 di Raspberry Pi
# Aktifkan 1-Wire dulu: tambahkan "dtoverlay=w1-gpio" di /boot/firmware/config.txt
import time
import tm1637
from w1thermsensor import W1ThermSensor

layar = tm1637.TM1637(clk=17, dio=27)
layar.brightness(4)

try:
    sensor = W1ThermSensor()
except Exception:
    layar.show("----")
    print("Sensor DS18B20 tidak ditemukan, periksa kabel GPIO4")
    raise SystemExit

terendah = None
tertinggi = None

while True:
    suhu = sensor.get_temperature()
    bulat = round(suhu)
    terendah = bulat if terendah is None else min(terendah, bulat)
    tertinggi = bulat if tertinggi is None else max(tertinggi, bulat)
    layar.temperature(bulat)
    print(f"Suhu {suhu:.1f} C (min {terendah}, maks {tertinggi})")
    time.sleep(1)
