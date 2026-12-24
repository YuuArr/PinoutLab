# Alarm api dan hujan dengan gpiozero di Raspberry Pi
# DO modul aktif LOW: pull_up=True membuat is_active benar saat DO LOW.
from gpiozero import DigitalInputDevice, Buzzer, LED
from signal import pause

api = DigitalInputDevice(17, pull_up=True)
hujan = DigitalInputDevice(27, pull_up=True)
buzzer = Buzzer(22)
lampu_hujan = LED(25)


def api_terdeteksi():
    print("API TERDETEKSI! Alarm berbunyi")
    buzzer.beep(on_time=0.2, off_time=0.2)


def api_padam():
    print("Api padam, alarm berhenti")
    buzzer.off()


def mulai_hujan():
    print("Hujan turun, angkat jemuran")
    lampu_hujan.on()


def hujan_reda():
    print("Hujan reda")
    lampu_hujan.off()


api.when_activated = api_terdeteksi
api.when_deactivated = api_padam
hujan.when_activated = mulai_hujan
hujan.when_deactivated = hujan_reda
print("Siaga. Geser slider sensor api atau hujan.")
pause()
