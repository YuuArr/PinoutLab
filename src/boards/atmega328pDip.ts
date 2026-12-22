import type { PartDef, PinDef, PinKind, Voltage } from '../geometry/types';
import { PITCH_MM } from '../geometry/types';

/** Jarak antar-baris DIP standar 0.3 inci. */
const ROW_SPACING_MM = 7.62;
const PINS_PER_SIDE = 14;
const MARGIN_MM = 1.27;

type Row = [label: string, func: string, kind?: PinKind, voltage?: Voltage];

/** Urutan pin 1 sampai 28 (berlawanan arah jarum jam dari kiri atas). */
const PINS: Row[] = [
  ['PC6 RESET', 'Reset (aktif LOW), butuh pull-up 10k', 'control'],
  ['PD0 RXD', 'PD0 · RX UART · Arduino D0'],
  ['PD1 TXD', 'PD1 · TX UART · Arduino D1'],
  ['PD2', 'PD2 · INT0 · Arduino D2'],
  ['PD3', 'PD3 · INT1 · OC2B (PWM) · Arduino D3'],
  ['PD4', 'PD4 · Arduino D4'],
  ['VCC', 'Catu daya 5V', 'power', '5V'],
  ['GND', 'Ground', 'ground', 'none'],
  ['PB6 XTAL1', 'Kristal 16 MHz', 'control'],
  ['PB7 XTAL2', 'Kristal 16 MHz', 'control'],
  ['PD5', 'PD5 · OC0B (PWM) · Arduino D5'],
  ['PD6', 'PD6 · OC0A (PWM) · Arduino D6'],
  ['PD7', 'PD7 · Arduino D7'],
  ['PB0', 'PB0 · ICP1 · Arduino D8'],
  ['PB1', 'PB1 · OC1A (PWM) · Arduino D9'],
  ['PB2', 'PB2 · OC1B (PWM) · SS · Arduino D10'],
  ['PB3 MOSI', 'PB3 · OC2A (PWM) · MOSI · Arduino D11'],
  ['PB4 MISO', 'PB4 · MISO · Arduino D12'],
  ['PB5 SCK', 'PB5 · SCK · Arduino D13'],
  ['AVCC', 'Catu daya ADC 5V', 'power', '5V'],
  ['AREF', 'Referensi ADC', 'control', 'none'],
  ['GND', 'Ground', 'ground', 'none'],
  ['PC0', 'PC0 · ADC0 · Arduino A0'],
  ['PC1', 'PC1 · ADC1 · Arduino A1'],
  ['PC2', 'PC2 · ADC2 · Arduino A2'],
  ['PC3', 'PC3 · ADC3 · Arduino A3'],
  ['PC4 SDA', 'PC4 · ADC4 · SDA · Arduino A4'],
  ['PC5 SCL', 'PC5 · ADC5 · SCL · Arduino A5'],
];

function position(index: number) {
  const leftSide = index < PINS_PER_SIDE;
  const row = leftSide ? index : 2 * PINS_PER_SIDE - 1 - index;
  return { x: leftSide ? MARGIN_MM : MARGIN_MM + ROW_SPACING_MM, y: MARGIN_MM + row * PITCH_MM };
}

const pins: PinDef[] = PINS.map(([label, func, kind = 'gpio', voltage = '5V'], i) => ({
  id: `P${i + 1}`,
  label,
  func,
  kind,
  voltage,
  at: position(i),
}));

export const atmega328pDip28: PartDef = {
  id: 'atmega328p-dip28',
  name: 'ATmega328P (DIP-28)',
  size: { w: ROW_SPACING_MM + 2 * MARGIN_MM, h: (PINS_PER_SIDE - 1) * PITCH_MM + 2 * MARGIN_MM },
  pins,
  source: 'Microchip ATmega328P datasheet (DS40002061), §1 Pin Configurations, kemasan 28P3 (PDIP 0.3").',
};
