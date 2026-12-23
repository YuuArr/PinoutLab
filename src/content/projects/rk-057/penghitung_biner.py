from gpiozero import Button, LED
from signal import pause

lampu = [LED(25), LED(23), LED(18)]
tombol = Button(12)
hitungan = 0


def tampilkan(n):
    for i, led in enumerate(lampu):
        led.value = (n >> i) & 1
    print("Hitungan %d = biner %s" % (n, format(n, "03b")))


def tambah():
    global hitungan
    hitungan = (hitungan + 1) % 8
    tampilkan(hitungan)


tombol.when_pressed = tambah
tampilkan(hitungan)
pause()
