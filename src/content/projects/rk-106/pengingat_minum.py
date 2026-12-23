from gpiozero import LED, Button, Buzzer
from time import sleep, monotonic

lampu = LED(18)
bel = Buzzer(25)
tombol = Button(12)
JEDA = 10  # detik, untuk mencoba. Ubah ke 1800 untuk 30 menit.

gelas = 0
berikutnya = monotonic() + JEDA

while True:
    if monotonic() >= berikutnya:
        print("Waktunya minum!")
        while not tombol.is_pressed:
            lampu.on()
            bel.on()
            sleep(0.2)
            bel.off()
            sleep(0.3)
            lampu.off()
            sleep(0.5)
        gelas += 1
        print("Sudah minum %d gelas" % gelas)
        berikutnya = monotonic() + JEDA
    sleep(0.1)
