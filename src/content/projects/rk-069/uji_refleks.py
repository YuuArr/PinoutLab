from gpiozero import LED, Buzzer, Button
from time import sleep, monotonic
import random

lampu = LED(18)
bel = Buzzer(25)
tombol = Button(12)
BATAS = 3


def tunggu_dilepas():
    while tombol.is_pressed:
        sleep(0.01)


print("Tekan tombol secepatnya saat LED menyala!")
while True:
    sleep(random.uniform(1, 3))
    if tombol.is_pressed:
        print("Curang! Lepaskan tombol dulu.")
        tunggu_dilepas()
        continue
    lampu.on()
    mulai = monotonic()
    while not tombol.is_pressed and monotonic() - mulai < BATAS:
        sleep(0.001)
    waktu = monotonic() - mulai
    lampu.off()
    if waktu >= BATAS:
        print("Terlalu lama. Coba lagi.")
    else:
        print("Waktu reaksi: %d ms" % (waktu * 1000))
        bel.on()
        sleep(0.1)
        bel.off()
    tunggu_dilepas()
