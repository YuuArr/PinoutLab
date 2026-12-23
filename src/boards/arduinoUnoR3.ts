import type { PartDef, PinDef, PinKind, Point, Voltage } from '../geometry/types';

const BOARD_W_MIL = 2700;
const BOARD_H_MIL = 2100;
const MM_PER_MIL = 0.0254;
const TOP_HEADER_Y_MIL = 2000;
const BOTTOM_HEADER_Y_MIL = 100;

/** Koordinat mil (y diukur dari tepi bawah, seperti gambar referensi Arduino) ke mm tampak atas. */
export function milToMm(xMil: number, yMilFromBottom: number): Point {
  return { x: xMil * MM_PER_MIL, y: (BOARD_H_MIL - yMilFromBottom) * MM_PER_MIL };
}

type Row = [id: string, label: string, xMil: number, func: string, kind?: PinKind, voltage?: Voltage, warn?: string];

const SERIAL_USB = 'Dipakai Serial USB untuk upload dan Serial Monitor. Hindari untuk komponen lain.';

const TOP: Row[] = [
  ['SCL', 'SCL', 840, 'I²C SCL (tersambung ke A5)'],
  ['SDA', 'SDA', 940, 'I²C SDA (tersambung ke A4)'],
  ['AREF', 'AREF', 1040, 'Tegangan referensi ADC', 'control', 'none'],
  ['GND-T', 'GND', 1140, 'Ground', 'ground', 'none'],
  ['D13', '13', 1240, 'D13 · SPI SCK · LED "L" onboard'],
  ['D12', '12', 1340, 'D12 · SPI MISO'],
  ['D11', '~11', 1440, 'D11 · PWM · SPI MOSI'],
  ['D10', '~10', 1540, 'D10 · PWM · SPI SS'],
  ['D9', '~9', 1640, 'D9 · PWM'],
  ['D8', '8', 1740, 'D8'],
  ['D7', '7', 1900, 'D7'],
  ['D6', '~6', 2000, 'D6 · PWM'],
  ['D5', '~5', 2100, 'D5 · PWM'],
  ['D4', '4', 2200, 'D4'],
  ['D3', '~3', 2300, 'D3 · PWM · interupsi INT1'],
  ['D2', '2', 2400, 'D2 · interupsi INT0'],
  ['D1', 'TX→1', 2500, 'D1 · TX serial', 'gpio', '5V', SERIAL_USB],
  ['D0', 'RX←0', 2600, 'D0 · RX serial', 'gpio', '5V', SERIAL_USB],
];

const BOTTOM: Row[] = [
  ['NC', '', 1000, 'Tidak tersambung', 'nc', 'none'],
  ['IOREF', 'IOREF', 1100, 'Referensi tegangan logika (5V)', 'power', '5V'],
  ['RESET', 'RESET', 1200, 'Reset (aktif LOW)', 'control', '5V'],
  ['3V3', '3.3V', 1300, 'Keluaran 3.3V (maks. 50 mA)', 'power', '3V3'],
  ['5V', '5V', 1400, 'Keluaran 5V', 'power', '5V'],
  ['GND-1', 'GND', 1500, 'Ground', 'ground', 'none'],
  ['GND-2', 'GND', 1600, 'Ground', 'ground', 'none'],
  ['VIN', 'Vin', 1700, 'Masukan 7–12V (sama dengan jack DC)', 'power', 'VIN'],
  ['A0', 'A0', 2000, 'A0 · ADC'],
  ['A1', 'A1', 2100, 'A1 · ADC'],
  ['A2', 'A2', 2200, 'A2 · ADC'],
  ['A3', 'A3', 2300, 'A3 · ADC'],
  ['A4', 'A4', 2400, 'A4 · ADC · I²C SDA'],
  ['A5', 'A5', 2500, 'A5 · ADC · I²C SCL'],
];

function toPins(rows: Row[], yMil: number): PinDef[] {
  return rows.map(([id, label, xMil, func, kind = 'gpio', voltage = '5V', warn]) => ({
    id,
    label,
    func,
    kind,
    voltage,
    at: milToMm(xMil, yMil),
    ...(warn ? { warn } : {}),
  }));
}

export const arduinoUnoR3: PartDef = {
  id: 'arduino-uno-r3',
  name: 'Arduino Uno R3',
  size: { w: BOARD_W_MIL * MM_PER_MIL, h: BOARD_H_MIL * MM_PER_MIL },
  pins: [
    ...toPins(TOP, TOP_HEADER_Y_MIL),
    ...toPins(BOTTOM, BOTTOM_HEADER_Y_MIL),
    // Soket USB-B di tepi kiri papan: daya 5V dan upload program.
    { id: 'USB', label: 'USB', func: 'Soket USB-B: daya 5V dan upload program', kind: 'usb', voltage: '5V', at: { x: -2.6, y: 15.1 } },
  ],
  source:
    'Koordinat header dalam mil dari gambar referensi Arduino Uno Rev3 (arduino.cc, file desain Eagle Rev3); fungsi pin: ATmega328P datasheet & skema Uno Rev3.',
};
