# Alarm gerak: PIR, LED RGB, dan buzzer dengan gpiozero
from time import sleep

from gpiozero import Buzzer, MotionSensor, RGBLED

pir = MotionSensor(17)
lampu = RGBLED(18, 23, 24)
buzzer = Buzzer(25)

BIRU = (0, 0, 1)
MERAH = (1, 0, 0)
HIJAU = (0, 1, 0)
MATI = (0, 0, 0)

kejadian = 0
lampu.color = BIRU
print("Alarm siaga. Lampu biru = menunggu gerakan.")

while True:
    pir.wait_for_motion()
    kejadian += 1
    print("Gerakan ke-%d terdeteksi!" % kejadian)
    while pir.motion_detected:
        lampu.color = MERAH
        buzzer.on()
        sleep(0.2)
        lampu.color = MATI
        buzzer.off()
        sleep(0.2)
    print("Gerakan berhenti")
    lampu.color = HIJAU
    sleep(2)
    lampu.color = BIRU
