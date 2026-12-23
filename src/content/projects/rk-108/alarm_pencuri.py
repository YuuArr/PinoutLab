import RPi.GPIO as GPIO
import time

TRIG = 23
ECHO = 24
BUZZER = 7
SELISIH = 15

GPIO.setmode(GPIO.BCM)
GPIO.setup(TRIG, GPIO.OUT, initial=GPIO.LOW)
GPIO.setup(ECHO, GPIO.IN)
GPIO.setup(BUZZER, GPIO.OUT, initial=GPIO.LOW)


def ukur_jarak():
    GPIO.output(TRIG, GPIO.HIGH)
    time.sleep(0.00001)
    GPIO.output(TRIG, GPIO.LOW)
    batas = time.time() + 0.04
    mulai = time.time()
    while GPIO.input(ECHO) == 0 and time.time() < batas:
        mulai = time.time()
    selesai = mulai
    while GPIO.input(ECHO) == 1 and time.time() < batas:
        selesai = time.time()
    return (selesai - mulai) * 34300 / 2


def bunyi(kali):
    for _ in range(kali):
        GPIO.output(BUZZER, GPIO.HIGH)
        time.sleep(0.2)
        GPIO.output(BUZZER, GPIO.LOW)
        time.sleep(0.1)


try:
    print("Kalibrasi, jangan ada yang lewat...")
    total = 0
    for _ in range(5):
        total += ukur_jarak()
        time.sleep(0.1)
    acuan = total / 5
    print("Siaga. Jarak acuan %.0f cm" % acuan)
    while True:
        jarak = ukur_jarak()
        if jarak < acuan - SELISIH:
            print("Penyusup! Jarak %.0f cm" % jarak)
            bunyi(3)
        time.sleep(0.2)
finally:
    GPIO.cleanup()
