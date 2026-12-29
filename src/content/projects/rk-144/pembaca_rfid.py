# Pembaca RFID di Raspberry Pi: LED hijau untuk kartu terdaftar, merah untuk kartu asing
import time
import RPi.GPIO as GPIO
from mfrc522 import SimpleMFRC522

LED_HIJAU = 17
LED_MERAH = 22

# ID = UID 4 byte + byte cek (BCC), dibaca sebagai satu bilangan.
TERDAFTAR = {
    525045187744: "Kartu A",
    979563601948: "Gantungan kunci",
}

GPIO.setwarnings(False)
GPIO.setmode(GPIO.BCM)
GPIO.setup(LED_HIJAU, GPIO.OUT)
GPIO.setup(LED_MERAH, GPIO.OUT)
pembaca = SimpleMFRC522()   # SPI0: CE0, RST di GPIO25

def kedip(pin, lama):
    GPIO.output(pin, GPIO.HIGH)
    time.sleep(lama)
    GPIO.output(pin, GPIO.LOW)

try:
    print("Tempelkan kartu...")
    while True:
        id_kartu = pembaca.read_id()      # menunggu sampai ada kartu
        nama = TERDAFTAR.get(id_kartu)
        if nama:
            print("Halo,", nama, "-", id_kartu)
            kedip(LED_HIJAU, 1)
        else:
            print("Kartu tidak dikenal:", id_kartu)
            kedip(LED_MERAH, 1)
        time.sleep(0.5)
finally:
    GPIO.cleanup()
