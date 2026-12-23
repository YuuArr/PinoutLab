from gpiozero import LED, Button
from time import sleep

lampu_a = LED(18)
lampu_b = LED(23)
tombol_a = Button(25)
tombol_b = Button(12)


def umumkan(lampu, nama):
    lampu.on()
    print("Pemain %s paling cepat!" % nama)
    sleep(3)
    lampu.off()
    print("Siap untuk soal berikutnya.")


print("Kuis siap. Tekan tombol secepatnya!")
while True:
    if tombol_a.is_pressed:
        umumkan(lampu_a, "A")
    elif tombol_b.is_pressed:
        umumkan(lampu_b, "B")
    sleep(0.005)
