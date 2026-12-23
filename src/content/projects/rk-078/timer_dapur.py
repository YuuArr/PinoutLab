from gpiozero import LED, Button, Buzzer
from time import sleep, monotonic

lampu = LED(18)
bel = Buzzer(25)
tombol = Button(12)
TAMBAH = 5
TUNGGU = 3

detik = 0
terakhir = 0


def tambah():
    global detik, terakhir
    detik += TAMBAH
    terakhir = monotonic()
    print("Timer: %d detik" % detik)


tombol.when_pressed = tambah
print("Tekan tombol untuk menambah 5 detik")

while True:
    if detik > 0 and monotonic() - terakhir > TUNGGU:
        print("Mulai menghitung mundur")
        while detik > 0:
            lampu.on()
            sleep(0.2)
            lampu.off()
            sleep(0.8)
            detik -= 1
            print("Sisa %d detik" % detik)
        print("Waktu habis!")
        for _ in range(3):
            bel.on()
            sleep(0.2)
            bel.off()
            sleep(0.2)
    sleep(0.05)
