from gpiozero import PWMLED
from math import sin, pi
from time import sleep, monotonic

lampu = [PWMLED(18), PWMLED(23), PWMLED(25)]
PERIODE = 2

mulai = monotonic()
while True:
    t = monotonic() - mulai
    for i, led in enumerate(lampu):
        led.value = (sin(2 * pi * (t / PERIODE - i / 3)) + 1) / 2
    sleep(0.05)
