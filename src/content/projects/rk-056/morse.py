from gpiozero import LED, Buzzer
from time import sleep

lampu = LED(18)
bel = Buzzer(25)
TITIK = 0.2

MORSE = {
    "A": ".-", "B": "-...", "C": "-.-.", "D": "-..", "E": ".", "F": "..-.",
    "G": "--.", "H": "....", "I": "..", "J": ".---", "K": "-.-", "L": ".-..",
    "M": "--", "N": "-.", "O": "---", "P": ".--.", "Q": "--.-", "R": ".-.",
    "S": "...", "T": "-", "U": "..-", "V": "...-", "W": ".--", "X": "-..-",
    "Y": "-.--", "Z": "--..",
}


def bunyi(lama):
    lampu.on()
    bel.on()
    sleep(lama)
    lampu.off()
    bel.off()
    sleep(TITIK)


def kirim(kata):
    for huruf in kata.upper():
        if huruf == " ":
            sleep(TITIK * 4)
            continue
        kode = MORSE.get(huruf)
        if kode is None:
            continue
        print(huruf, kode)
        for tanda in kode:
            bunyi(TITIK if tanda == "." else TITIK * 3)
        sleep(TITIK * 2)


while True:
    kirim("SOS")
    sleep(2)
