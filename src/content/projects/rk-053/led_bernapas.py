from gpiozero import PWMLED
from time import sleep

lampu = PWMLED(18)
LANGKAH = 50
JEDA = 0.02

while True:
    for i in range(LANGKAH + 1):
        lampu.value = i / LANGKAH
        sleep(JEDA)
    for i in range(LANGKAH, -1, -1):
        lampu.value = i / LANGKAH
        sleep(JEDA)
