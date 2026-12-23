from gpiozero import LED, Button
from time import sleep, monotonic

lampu = LED(17)
tombol = Button(27)
LAMA = 5

mati_pada = 0


def tekan():
    global mati_pada
    mati_pada = monotonic() + LAMA
    lampu.on()
    print("Lampu menyala %d detik" % LAMA)


tombol.when_pressed = tekan

while True:
    if lampu.is_lit and monotonic() >= mati_pada:
        lampu.off()
        print("Lampu padam")
    sleep(0.1)
