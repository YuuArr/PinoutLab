from gpiozero import LED
from time import sleep

merah = LED(18)
kuning = LED(23)
hijau = LED(25)


def nyalakan(m, k, h):
    merah.value = m
    kuning.value = k
    hijau.value = h


while True:
    nyalakan(1, 0, 0)
    print("Merah: berhenti")
    sleep(3)
    nyalakan(0, 0, 1)
    print("Hijau: jalan")
    sleep(3)
    nyalakan(0, 1, 0)
    print("Kuning: hati-hati")
    sleep(1)
