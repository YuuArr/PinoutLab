from gpiozero import Button, LED
from time import sleep
import random

lampu = [LED(25), LED(23), LED(18)]
tombol = Button(12)


def tampilkan(n):
    for i, led in enumerate(lampu):
        led.value = (n >> i) & 1


def lempar():
    for _ in range(8):
        tampilkan(random.randint(1, 6))
        sleep(0.08)
    hasil = random.randint(1, 6)
    tampilkan(hasil)
    print("Dadu: %d (biner %s)" % (hasil, format(hasil, "03b")))


print("Tekan tombol untuk melempar dadu.")
while True:
    tombol.wait_for_press()
    lempar()
    while tombol.is_pressed:
        sleep(0.01)
