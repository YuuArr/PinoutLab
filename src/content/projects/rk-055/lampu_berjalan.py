import RPi.GPIO as GPIO
import time

LED = [18, 23, 25, 7, 12]
JEDA = 0.1

GPIO.setmode(GPIO.BCM)
GPIO.setup(LED, GPIO.OUT, initial=GPIO.LOW)

try:
    while True:
        urutan = LED + LED[-2:0:-1]
        for pin in urutan:
            GPIO.output(pin, GPIO.HIGH)
            time.sleep(JEDA)
            GPIO.output(pin, GPIO.LOW)
finally:
    GPIO.cleanup()
