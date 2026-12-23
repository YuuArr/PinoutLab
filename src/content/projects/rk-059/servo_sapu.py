import RPi.GPIO as GPIO
import time

SERVO = 18

GPIO.setmode(GPIO.BCM)
GPIO.setup(SERVO, GPIO.OUT)
pwm = GPIO.PWM(SERVO, 50)
pwm.start(0)


def putar(sudut):
    duty = 2.5 + sudut * 9.5 / 180
    pwm.ChangeDutyCycle(duty)
    print("Sudut %d derajat, duty %.1f%%" % (sudut, duty))
    time.sleep(1)


try:
    while True:
        for sudut in (0, 45, 90, 135, 180, 90):
            putar(sudut)
finally:
    pwm.stop()
    GPIO.cleanup()
