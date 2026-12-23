from gpiozero import Button, Buzzer
from signal import pause

tombol = Button(25)
bel = Buzzer(18)
tamu = 0


def ada_tamu():
    global tamu
    tamu += 1
    print("Ting-tong! Tamu ke-%d" % tamu)
    bel.blink(on_time=0.3, off_time=0.2, n=2)


tombol.when_pressed = ada_tamu
print("Bel siap. Tekan tombol.")
pause()
