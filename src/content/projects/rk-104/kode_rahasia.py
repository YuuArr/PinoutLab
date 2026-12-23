from gpiozero import LED, Button, Buzzer
from time import sleep, monotonic

lampu = LED(18)
bel = Buzzer(25)
tombol = Button(12)
KODE = 3
WAKTU = 2

jumlah = 0
mulai = 0


def tekan():
    global jumlah, mulai
    if jumlah == 0:
        mulai = monotonic()
    jumlah += 1


tombol.when_pressed = tekan

while True:
    if jumlah > 0 and monotonic() - mulai > WAKTU:
        if jumlah == KODE:
            print("Kode benar, pintu terbuka")
            lampu.on()
            sleep(3)
            lampu.off()
        else:
            print("Kode salah (%d tekanan)" % jumlah)
            bel.on()
            sleep(1)
            bel.off()
        jumlah = 0
    sleep(0.05)
