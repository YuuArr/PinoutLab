import RPi.GPIO as GPIO
import time

TRIG = 23
ECHO = 24
BUZZER = 7
BATAS = 50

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


jumlah = 0
ada = False
try:
    while True:
        jarak = ukur_jarak()
        dekat = 0 < jarak < BATAS
        if dekat and not ada:
            jumlah += 1
            print("Pengunjung ke-%d" % jumlah)
            GPIO.output(BUZZER, GPIO.HIGH)
            time.sleep(0.1)
            GPIO.output(BUZZER, GPIO.LOW)
        ada = dekat
        time.sleep(0.2)
finally:
    GPIO.cleanup()
