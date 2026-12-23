from gpiozero import LED, Button
from random import choice
from time import sleep

angka = LED(18)
gambar = LED(23)
tombol = Button(25)
hasil = {"Angka": 0, "Gambar": 0}

print("Tekan tombol untuk melempar koin")
while True:
    tombol.wait_for_press()
    angka.off()
    gambar.off()
    for _ in range(3):
        angka.on()
        sleep(0.1)
        angka.off()
        gambar.on()
        sleep(0.1)
        gambar.off()
    sisi = choice(["Angka", "Gambar"])
    hasil[sisi] += 1
    (angka if sisi == "Angka" else gambar).on()
    print("%s! (Angka %d, Gambar %d)" % (sisi, hasil["Angka"], hasil["Gambar"]))
    tombol.wait_for_release()
