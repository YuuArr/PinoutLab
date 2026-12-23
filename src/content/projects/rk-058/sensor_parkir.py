import RPi.GPIO as GPIO
import time

TRIG = 23
ECHO = 24
BUZZER = 7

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


def bip(nyala, diam):
    GPIO.output(BUZZER, GPIO.HIGH)
    time.sleep(nyala)
    GPIO.output(BUZZER, GPIO.LOW)
    time.sleep(diam)


try:
    while True:
        jarak = ukur_jarak()
        print("Jarak: %.0f cm" % jarak)
        if jarak < 10:
            bip(0.4, 0)
        elif jarak < 30:
            bip(0.1, 0.2)
        else:
            time.sleep(0.3)
finally:
    GPIO.cleanup()
