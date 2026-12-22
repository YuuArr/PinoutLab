import { headerRow } from '../geometry/headers';
import type { PartDef } from '../geometry/types';

/** Ujung konektor kabel servo (housing 3 pin 2.54 mm) di sisi kiri gambar. */
const CONNECTOR_X_MM = 1.7;
const FIRST_PIN_Y_MM = 7.0;

export const sg90: PartDef = {
  id: 'sg90',
  name: 'Servo mikro SG90',
  size: { w: 41.2, h: 13.6 },
  pins: headerRow({ x: CONNECTOR_X_MM, y: FIRST_PIN_Y_MM }, 'down', [
    { id: 'GND', label: 'Cokelat', func: 'Kabel cokelat — Ground', kind: 'ground', voltage: 'none' },
    {
      id: '5V',
      label: 'Merah',
      func: 'Kabel merah — catu daya 4.8–6V',
      kind: 'power',
      voltage: '5V',
      warn: 'Arus servo bisa > 500 mA saat bergerak: pakai catu daya terpisah bila servo lebih dari satu.',
    },
    { id: 'SIG', label: 'Oranye', func: 'Kabel oranye — sinyal PWM 50 Hz (pulsa 0.5–2.4 ms)', kind: 'gpio', voltage: '5V' },
  ]),
  source: 'TowerPro SG90 datasheet — badan 22.2×11.8 mm, kabel cokelat/merah/oranye, konektor 3 pin 2.54 mm.',
};
