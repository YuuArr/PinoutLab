from gpiozero import LED
from time import sleep

lampu = LED(17)
TITIK = 0.2


def kedip(lama):
    lampu.on()
    sleep(lama)
    lampu.off()
    sleep(TITIK)


def huruf(kode):
    for tanda in kode:
        kedip(TITIK if tanda == "." else TITIK * 3)
    sleep(TITIK * 2)


while True:
    for kode in ("...", "---", "..."):
        huruf(kode)
    print("SOS terkirim")
    sleep(TITIK * 4)
