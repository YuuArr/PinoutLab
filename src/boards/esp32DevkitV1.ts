import { headerRow, type PinSpec } from '../geometry/headers';
import type { PartDef, PinKind, Voltage } from '../geometry/types';

const STRAPPING = 'Strapping pin: menentukan mode boot. Hindari beban yang menariknya HIGH/LOW saat menyala.';
const INPUT_ONLY = 'Input saja: tidak bisa dipakai sebagai output dan tidak punya pull-up internal.';
const SERIAL_USB = 'Dipakai Serial USB untuk upload dan Serial Monitor. Hindari untuk komponen lain.';

function pin(side: 'L' | 'R', label: string, func: string, opts: { kind?: PinKind; voltage?: Voltage; warn?: string } = {}): PinSpec {
  return {
    id: `${side}-${label}`,
    label,
    func,
    kind: opts.kind ?? 'gpio',
    voltage: opts.voltage ?? '3V3',
    ...(opts.warn ? { warn: opts.warn } : {}),
  };
}

const LEFT: PinSpec[] = [
  pin('L', 'EN', 'EN — reset chip (aktif LOW)', { kind: 'control' }),
  pin('L', 'VP', 'GPIO36 / VP · ADC1_CH0', { warn: INPUT_ONLY }),
  pin('L', 'VN', 'GPIO39 / VN · ADC1_CH3', { warn: INPUT_ONLY }),
  pin('L', 'D34', 'GPIO34 · ADC1_CH6', { warn: INPUT_ONLY }),
  pin('L', 'D35', 'GPIO35 · ADC1_CH7', { warn: INPUT_ONLY }),
  pin('L', 'D32', 'GPIO32 · ADC1_CH4 · Touch9'),
  pin('L', 'D33', 'GPIO33 · ADC1_CH5 · Touch8'),
  pin('L', 'D25', 'GPIO25 · DAC1 · ADC2_CH8'),
  pin('L', 'D26', 'GPIO26 · DAC2 · ADC2_CH9'),
  pin('L', 'D27', 'GPIO27 · ADC2_CH7 · Touch7'),
  pin('L', 'D14', 'GPIO14 · ADC2_CH6 · Touch6'),
  pin('L', 'D12', 'GPIO12 · ADC2_CH5 · Touch5', { warn: `${STRAPPING} HIGH saat boot membuat ESP32 gagal menyala.` }),
  pin('L', 'D13', 'GPIO13 · ADC2_CH4 · Touch4'),
  pin('L', 'GND', 'Ground', { kind: 'ground', voltage: 'none' }),
  pin('L', 'VIN', 'VIN — 5V dari USB, atau masukan 5V', { kind: 'power', voltage: 'VIN' }),
];

const RIGHT: PinSpec[] = [
  pin('R', 'D23', 'GPIO23 · VSPI MOSI'),
  pin('R', 'D22', 'GPIO22 · I²C SCL'),
  pin('R', 'TX0', 'GPIO1 · TX0', { warn: SERIAL_USB }),
  pin('R', 'RX0', 'GPIO3 · RX0', { warn: SERIAL_USB }),
  pin('R', 'D21', 'GPIO21 · I²C SDA'),
  pin('R', 'D19', 'GPIO19 · VSPI MISO'),
  pin('R', 'D18', 'GPIO18 · VSPI SCK'),
  pin('R', 'D5', 'GPIO5 · VSPI SS', { warn: STRAPPING }),
  pin('R', 'TX2', 'GPIO17 · TX2'),
  pin('R', 'RX2', 'GPIO16 · RX2'),
  pin('R', 'D4', 'GPIO4 · ADC2_CH0 · Touch0'),
  pin('R', 'D2', 'GPIO2 · LED biru onboard', { warn: STRAPPING }),
  pin('R', 'D15', 'GPIO15 · ADC2_CH3', { warn: STRAPPING }),
  pin('R', 'GND', 'Ground', { kind: 'ground', voltage: 'none' }),
  pin('R', '3V3', '3.3V keluaran regulator (maks. ± 500 mA)', { kind: 'power' }),
];

/** Jarak baris kiri-kanan (0.9 inci). */
const ROW_SPACING_MM = 22.86;
const BOARD_W_MM = 28.2;
const FIRST_PIN_Y_MM = 16.2;
const LEFT_X_MM = (BOARD_W_MM - ROW_SPACING_MM) / 2;

export const esp32DevkitV1: PartDef = {
  id: 'esp32-devkit-v1',
  name: 'ESP32 DevKit V1 (30 pin)',
  size: { w: BOARD_W_MM, h: 54.5 },
  pins: [
    ...headerRow({ x: LEFT_X_MM, y: FIRST_PIN_Y_MM }, 'down', LEFT),
    ...headerRow({ x: LEFT_X_MM + ROW_SPACING_MM, y: FIRST_PIN_Y_MM }, 'down', RIGHT),
    // Soket micro-USB di ujung bawah papan: daya 5V (ke VIN lewat dioda) dan upload program.
    { id: 'USB', label: 'USB', func: 'Soket micro-USB: daya 5V dan upload program', kind: 'usb', voltage: '5V', at: { x: 14.1, y: 55.4 } },
  ],
  source:
    'Urutan dan label pin: silkscreen DOIT ESP32 DevKit V1 30 pin; fungsi GPIO: Espressif ESP32 Datasheet §2.2 & ESP32 Technical Reference Manual (IO_MUX). ' +
    'Ukuran board, jarak baris 22.86 mm dan posisi pin pertama: PERKIRAAN, belum diukur dari board fisik.',
};
