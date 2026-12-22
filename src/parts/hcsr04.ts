import { headerRow } from '../geometry/headers';
import type { PartDef } from '../geometry/types';
import { PITCH_MM } from '../geometry/types';

const W_MM = 45;
const PIN_Y_MM = 19.5;
const FIRST_PIN_X_MM = W_MM / 2 - 1.5 * PITCH_MM;

export const hcsr04: PartDef = {
  id: 'hc-sr04',
  name: 'Sensor jarak ultrasonik HC-SR04',
  size: { w: W_MM, h: 20.5 },
  pins: headerRow({ x: FIRST_PIN_X_MM, y: PIN_Y_MM }, 'right', [
    { id: 'VCC', label: 'VCC', func: 'Catu daya 5V', kind: 'power', voltage: '5V' },
    { id: 'TRIG', label: 'Trig', func: 'TRIG — masukan pemicu, pulsa HIGH 10 µs', kind: 'gpio', voltage: '5V' },
    {
      id: 'ECHO',
      label: 'Echo',
      func: 'ECHO — keluaran, lebar pulsa = waktu tempuh gelombang',
      kind: 'gpio',
      voltage: '5V',
      warn: 'Keluaran 5V: ke ESP32/Raspberry Pi wajib lewat pembagi tegangan 1k/2k.',
    },
    { id: 'GND', label: 'Gnd', func: 'Ground', kind: 'ground', voltage: 'none' },
  ]),
  source: 'HC-SR04 Ultrasonic Ranging Module datasheet (Elecfreaks) — ukuran 45×20 mm, header 4 pin 2.54 mm.',
};
