import RPi.GPIO as GPIO
import time

LED = 17
TOMBOL = 27

GPIO.setmode(GPIO.BCM)
GPIO.setup(LED, GPIO.OUT)
GPIO.setup(TOMBOL, GPIO.IN, pull_up_down=GPIO.PUD_UP)

try:
    while True:
        ditekan = GPIO.input(TOMBOL) == GPIO.LOW
        GPIO.output(LED, GPIO.HIGH if ditekan else GPIO.LOW)
        time.sleep(0.02)
finally:
    GPIO.cleanup()
