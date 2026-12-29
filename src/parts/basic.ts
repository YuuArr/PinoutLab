import { headerRow } from '../geometry/headers';
import { PITCH_MM, type PartDef } from '../geometry/types';

/** LED 5 mm tampak depan: kubah di atas, kaki ke bawah. */
export const led5mm: PartDef = {
  id: 'led-5mm',
  name: 'LED 5 mm',
  size: { w: 5.8, h: 16 },
  pins: headerRow({ x: 5.8 / 2 - PITCH_MM / 2, y: 15 }, 'right', [
    { id: 'A', label: 'A+', func: 'Anoda (+) — kaki lebih panjang', kind: 'gpio', voltage: 'none' },
    { id: 'K', label: 'K−', func: 'Katoda (−) — kaki pendek, sisi badan yang rata', kind: 'gpio', voltage: 'none' },
  ]),
  source: 'LED 5 mm (T-1¾) standar — diameter 5 mm, kaki berjarak 2.54 mm, kaki panjang = anoda.',
};

/** Resistor 1/4 W aksial, kaki ditekuk 4 pitch (10.16 mm). */
export const resistor: PartDef = {
  id: 'resistor',
  name: 'Resistor 1/4 W',
  size: { w: 12, h: 3 },
  pins: headerRow({ x: 0.92, y: 1.5 }, 'right', [
    { id: '1', label: '', func: 'Kaki resistor (tidak berkutub)', kind: 'gpio', voltage: 'none' },
    { id: '2', label: '', func: 'Kaki resistor (tidak berkutub)', kind: 'gpio', voltage: 'none' },
  ], PITCH_MM * 4),
  source: 'Resistor film karbon 1/4 W — badan 6.3×2.3 mm, kaki ditekuk 10.16 mm untuk breadboard.',
};

const BTN_SPAN_MM = 6.5;
const BTN_ROW_MM = 4.5;
const BTN_X0 = 0.75;
const BTN_Y0 = 1.75;

/** Tombol taktil 6×6 mm. 1a–1b tersambung di dalam, 2a–2b juga; ditekan = 1 tersambung ke 2. */
export const button6mm: PartDef = {
  id: 'button-6mm',
  name: 'Tombol taktil 6×6 mm',
  size: { w: 8, h: 8 },
  pins: [
    { id: '1a', label: '', at: { x: BTN_X0, y: BTN_Y0 }, func: 'Kaki 1 (tersambung dengan kaki 1 di seberang)', kind: 'gpio', voltage: 'none' },
    { id: '1b', label: '', at: { x: BTN_X0 + BTN_SPAN_MM, y: BTN_Y0 }, func: 'Kaki 1 (tersambung dengan kaki 1 di seberang)', kind: 'gpio', voltage: 'none' },
    { id: '2a', label: '', at: { x: BTN_X0, y: BTN_Y0 + BTN_ROW_MM }, func: 'Kaki 2 — tersambung ke kaki 1 saat ditekan', kind: 'gpio', voltage: 'none' },
    { id: '2b', label: '', at: { x: BTN_X0 + BTN_SPAN_MM, y: BTN_Y0 + BTN_ROW_MM }, func: 'Kaki 2 — tersambung ke kaki 1 saat ditekan', kind: 'gpio', voltage: 'none' },
  ],
  source: 'Tombol taktil 6×6 mm THT (mis. Omron B3F) — kaki berjarak 6.5 × 4.5 mm.',
};

/** Pasangan pin yang tersambung di dalam tombol. */
export const BUTTON_INTERNAL: [string, string][] = [
  ['1a', '1b'],
  ['2a', '2b'],
];

export const buzzer: PartDef = {
  id: 'buzzer',
  name: 'Buzzer aktif 5V',
  size: { w: 12, h: 12 },
  pins: headerRow({ x: 6 - (PITCH_MM * 3) / 2, y: 6 }, 'right', [
    { id: 'P', label: '+', func: 'Kaki + (lebih panjang)', kind: 'gpio', voltage: 'none' },
    { id: 'N', label: '−', func: 'Kaki − ke GND', kind: 'gpio', voltage: 'none' },
  ], PITCH_MM * 3),
  source: 'Buzzer aktif 12 mm (TMB12A05) — diameter 12 mm, kaki berjarak 7.62 mm, berbunyi saat diberi 3.3–5V.',
};

const POT_PITCH_MM = 5;

export const potentiometer: PartDef = {
  id: 'potentiometer',
  name: 'Potensiometer 10 kΩ',
  size: { w: 16, h: 20 },
  pins: headerRow({ x: 3, y: 18 }, 'right', [
    { id: '1', label: '1', func: 'Ujung 1 — ke GND', kind: 'gpio', voltage: 'none' },
    { id: 'W', label: 'W', func: 'Wiper — tegangan berubah saat diputar, ke pin analog', kind: 'gpio', voltage: 'none' },
    { id: '3', label: '3', func: 'Ujung 3 — ke 3.3V/5V', kind: 'gpio', voltage: 'none' },
  ], POT_PITCH_MM),
  source: 'Potensiometer putar WH148 B10K — badan 16 mm, tiga kaki berjarak 5 mm.',
};

const L298N_TERM_PITCH_MM = 5.08;

export const l298n: PartDef = {
  id: 'l298n',
  name: 'Driver motor L298N',
  size: { w: 43, h: 43 },
  pins: [
    ...headerRow({ x: 2.5, y: 16 }, 'down', [
      { id: 'OUT1', label: 'OUT1', func: 'Keluaran motor A', kind: 'gpio', voltage: 'none' },
      { id: 'OUT2', label: 'OUT2', func: 'Keluaran motor A', kind: 'gpio', voltage: 'none' },
    ], L298N_TERM_PITCH_MM),
    ...headerRow({ x: 40.5, y: 16 }, 'down', [
      { id: 'OUT3', label: 'OUT3', func: 'Keluaran motor B', kind: 'gpio', voltage: 'none' },
      { id: 'OUT4', label: 'OUT4', func: 'Keluaran motor B', kind: 'gpio', voltage: 'none' },
    ], L298N_TERM_PITCH_MM),
    ...headerRow({ x: 8, y: 40.5 }, 'right', [
      {
        id: '12V',
        label: '12V',
        func: 'Catu motor 7–12V (mis. baterai 2×18650)',
        kind: 'power',
        voltage: 'VIN',
        warn: 'Masukan 7–12V untuk motor. Jangan disambung ke pin 5V/3.3V board.',
      },
      { id: 'GND', label: 'GND', func: 'Ground — wajib disatukan dengan GND board', kind: 'ground', voltage: 'none' },
      { id: '5V', label: '5V', func: 'Keluaran 5V regulator modul (jumper 5V-EN terpasang)', kind: 'power', voltage: '5V' },
    ], L298N_TERM_PITCH_MM),
    ...headerRow({ x: 25, y: 40.5 }, 'right', [
      { id: 'ENA', label: 'ENA', func: 'Enable motor A (jumper terpasang = selalu aktif; lepas untuk PWM)', kind: 'gpio', voltage: '5V' },
      { id: 'IN1', label: 'IN1', func: 'Arah motor A', kind: 'gpio', voltage: '5V' },
      { id: 'IN2', label: 'IN2', func: 'Arah motor A', kind: 'gpio', voltage: '5V' },
      { id: 'IN3', label: 'IN3', func: 'Arah motor B', kind: 'gpio', voltage: '5V' },
      { id: 'IN4', label: 'IN4', func: 'Arah motor B', kind: 'gpio', voltage: '5V' },
      { id: 'ENB', label: 'ENB', func: 'Enable motor B (jumper terpasang = selalu aktif; lepas untuk PWM)', kind: 'gpio', voltage: '5V' },
    ]),
  ],
  source:
    'Modul L298N merah umum (43×43 mm) — terminal sekrup 5.08 mm, header kontrol 2.54 mm. Posisi pin PERKIRAAN dari foto modul; urutan pin sesuai silkscreen.',
};

export const ttMotor: PartDef = {
  id: 'tt-motor',
  name: 'Motor DC TT + gearbox',
  size: { w: 70, h: 22.5 },
  pins: [
    { id: 'M1', label: '', at: { x: 66.5, y: 8 }, func: 'Terminal motor (tukar kabel = arah terbalik)', kind: 'gpio', voltage: 'none' },
    { id: 'M2', label: '', at: { x: 66.5, y: 14.5 }, func: 'Terminal motor (tukar kabel = arah terbalik)', kind: 'gpio', voltage: 'none' },
  ],
  source: 'Motor TT 3–6V dengan gearbox 1:48 — badan 70×22.5 mm.',
};

export const battery2x18650: PartDef = {
  id: 'battery-2x18650',
  name: 'Baterai 2×18650 (7.4V)',
  size: { w: 77, h: 41 },
  pins: [
    { id: 'P', label: '+', at: { x: 2, y: 8 }, func: 'Kabel merah, + 7.4V (8.4V saat penuh)', kind: 'power', voltage: 'VIN' },
    { id: 'N', label: '−', at: { x: 2, y: 14 }, func: 'Kabel hitam, −', kind: 'ground', voltage: 'none' },
  ],
  source: 'Holder baterai 2×18650 seri — 77×41 mm, 2 × 3.7V nominal.',
};

/** Adaptor/charger USB 5V dengan kabel; ujung kabel (pin USB) dicolok ke soket USB board. */
export const usbPower: PartDef = {
  id: 'usb-power',
  name: 'Adaptor USB 5V + kabel',
  size: { w: 26, h: 22 },
  pins: [{ id: 'USB', label: 'USB', at: { x: 13, y: 0 }, func: 'Colokan kabel USB: 5V dan GND ke soket USB board', kind: 'usb', voltage: '5V' }],
  source: 'Adaptor USB 5V 2A (charger ponsel) atau power bank — keluaran 5V lewat kabel USB.',
};

export const power5v: PartDef = {
  id: 'power-5v',
  name: 'Catu daya 5V (modul USB)',
  size: { w: 20, h: 14 },
  pins: headerRow({ x: 10 - PITCH_MM / 2, y: 11.5 }, 'right', [
    { id: '5V', label: '5V', func: 'Keluaran 5V', kind: 'power', voltage: '5V' },
    { id: 'GND', label: 'GND', func: 'Ground', kind: 'ground', voltage: 'none' },
    { id: '3V3', label: '3.3V', func: 'Keluaran 3.3V dari regulator AMS1117 di modul (maks. ± 500 mA), untuk modul 3.3V seperti RC522', kind: 'power', voltage: '3V3' },
  ]),
  source: 'Modul catu USB dengan regulator AMS1117-3.3 (mis. modul catu breadboard): header 2.54 mm 5V, GND, dan 3.3V.',
};
