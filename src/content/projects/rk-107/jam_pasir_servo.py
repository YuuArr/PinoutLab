import RPi.GPIO as GPIO
import time

SERVO = 18
LAMA = 10
LANGKAH = 18

GPIO.setmode(GPIO.BCM)
GPIO.setup(SERVO, GPIO.OUT)
pwm = GPIO.PWM(SERVO, 50)
pwm.start(0)


def ke_sudut(sudut):
    pwm.ChangeDutyCycle(2.5 + sudut * 9.5 / 180)


try:
    while True:
        for langkah in range(LANGKAH + 1):
            ke_sudut(langkah * 180 / LANGKAH)
            print("Sisa %.1f detik" % (LAMA - langkah * LAMA / LANGKAH))
            time.sleep(LAMA / LANGKAH)
        print("Waktu habis! Jarum kembali ke awal")
        ke_sudut(0)
        time.sleep(1)
finally:
    pwm.stop()
    GPIO.cleanup()
