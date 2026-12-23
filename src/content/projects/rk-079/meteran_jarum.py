import RPi.GPIO as GPIO
import time

TRIG = 23
ECHO = 24
SERVO = 18
DEKAT = 5
JAUH = 50

GPIO.setmode(GPIO.BCM)
GPIO.setup(TRIG, GPIO.OUT, initial=GPIO.LOW)
GPIO.setup(ECHO, GPIO.IN)
GPIO.setup(SERVO, GPIO.OUT)
pwm = GPIO.PWM(SERVO, 50)
pwm.start(0)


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


def ke_sudut(jarak):
    jarak = min(max(jarak, DEKAT), JAUH)
    return (jarak - DEKAT) * 180 / (JAUH - DEKAT)


try:
    while True:
        jarak = ukur_jarak()
        sudut = ke_sudut(jarak)
        pwm.ChangeDutyCycle(2.5 + sudut * 9.5 / 180)
        print("Jarak %.0f cm -> jarum %.0f derajat" % (jarak, sudut))
        time.sleep(0.3)
finally:
    pwm.stop()
    GPIO.cleanup()
