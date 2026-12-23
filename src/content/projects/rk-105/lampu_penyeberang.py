from gpiozero import LED, Button
from time import sleep

merah = LED(18)
kuning = LED(23)
hijau = LED(25)
tombol = Button(12)


def nyalakan(lampu):
    for l in (merah, kuning, hijau):
        l.off()
    lampu.on()


nyalakan(hijau)
print("Kendaraan jalan. Tekan tombol untuk menyeberang.")
while True:
    tombol.wait_for_press()
    print("Permintaan menyeberang diterima")
    sleep(1)
    nyalakan(kuning)
    sleep(2)
    nyalakan(merah)
    print("Silakan menyeberang")
    sleep(5)
    nyalakan(hijau)
    print("Kendaraan jalan lagi")
