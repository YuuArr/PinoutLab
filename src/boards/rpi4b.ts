import type { PartDef, PinDef, PinKind, Voltage } from '../geometry/types';
import { PITCH_MM } from '../geometry/types';

const LABELS = [
  '3V3', '5V', 'GPIO2 SDA', '5V', 'GPIO3 SCL', 'GND', 'GPIO4', 'GPIO14 TXD', 'GND', 'GPIO15 RXD',
  'GPIO17', 'GPIO18', 'GPIO27', 'GND', 'GPIO22', 'GPIO23', '3V3', 'GPIO24', 'GPIO10 MOSI', 'GND',
  'GPIO9 MISO', 'GPIO25', 'GPIO11 SCLK', 'GPIO8 CE0', 'GND', 'GPIO7 CE1', 'ID_SD', 'ID_SC', 'GPIO5', 'GND',
  'GPIO6', 'GPIO12', 'GPIO13', 'GND', 'GPIO19', 'GPIO16', 'GPIO26', 'GPIO20', 'GND', 'GPIO21',
] as const;

/** Pusat header 40 pin: 32.5 mm dari tepi kiri, 3.5 mm dari tepi atas (gambar mekanik resmi Pi 4B). */
const HEADER_CENTER_X_MM = 32.5;
const HEADER_CENTER_Y_MM = 3.5;
const COLUMNS = 20;

function classify(label: string): { kind: PinKind; voltage: Voltage; func: string } {
  if (label === '3V3') return { kind: 'power', voltage: '3V3', func: 'Keluaran 3.3V' };
  if (label === '5V') return { kind: 'power', voltage: '5V', func: 'Keluaran 5V (langsung dari catu daya)' };
  if (label === 'GND') return { kind: 'ground', voltage: 'none', func: 'Ground' };
  if (label.startsWith('ID_')) return { kind: 'control', voltage: '3V3', func: 'EEPROM HAT — jangan dipakai' };
  return { kind: 'gpio', voltage: '3V3', func: `${label} · logika 3.3V, tidak toleran 5V` };
}

const firstColumnX = HEADER_CENTER_X_MM - ((COLUMNS - 1) * PITCH_MM) / 2;

const pins: PinDef[] = LABELS.map((label, i) => {
  const n = i + 1;
  const odd = n % 2 === 1;
  return {
    id: `P${n}`,
    label,
    ...classify(label),
    // Pin ganjil di baris dalam (lebih jauh dari tepi papan), genap di baris tepi.
    at: { x: firstColumnX + Math.floor(i / 2) * PITCH_MM, y: HEADER_CENTER_Y_MM + (odd ? PITCH_MM / 2 : -PITCH_MM / 2) },
  };
});

export const rpi4b: PartDef = {
  id: 'rpi4-b',
  name: 'Raspberry Pi 4 Model B',
  size: { w: 85, h: 56 },
  pins: [
    ...pins,
    // Soket USB-C di tepi bawah: satu-satunya masukan daya yang dianjurkan (5V 3A).
    { id: 'USB', label: 'USB-C', func: 'Soket USB-C: masukan daya 5V 3A', kind: 'usb', voltage: '5V', at: { x: 12, y: 57.5 } },
  ],
  source:
    'Raspberry Pi 4 Model B mechanical drawing (raspberrypi.com, datasheet) — ukuran 85×56 mm, header 40 pin; urutan pin: dokumentasi resmi GPIO Raspberry Pi.',
};
