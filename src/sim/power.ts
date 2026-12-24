import type { Circuit, PinRef } from '../circuit/types';
import type { PartId, Voltage } from '../geometry/types';
import { getPart } from '../parts/registry';
import type { Netlist } from './netlist';

/** Sumber daya: pin + (dengan tegangannya) dan pin −. */
const SUPPLY: Partial<Record<PartId, { high: string; low: string; volts: Voltage }>> = {
  'power-5v': { high: '5V', low: 'GND', volts: '5V' },
  'battery-2x18650': { high: 'P', low: 'N', volts: 'VIN' },
};

/** Pin masukan daya di header tiap board dan tegangan sumber yang aman untuknya. */
const HEADER_INPUTS: Partial<Record<PartId, { label: string; accepts: Voltage[] }[]>> = {
  // Pin 5V Uno melewati regulator: hanya 5V teregulasi. Vin lewat regulator: 7–12V.
  'arduino-uno-r3': [
    { label: '5V', accepts: ['5V'] },
    { label: 'Vin', accepts: ['VIN'] },
  ],
  // VIN DevKit masuk ke regulator AMS1117 3.3V: 5V sampai ±12V.
  'esp32-devkit-v1': [{ label: 'VIN', accepts: ['5V', 'VIN'] }],
  // Pin 5V Pi tersambung langsung ke jalur 5V tanpa regulator: hanya 5V.
  'rpi4-b': [{ label: '5V', accepts: ['5V'] }],
  // ATmega lepas: VCC (pin 7) butuh 5V teregulasi.
  'atmega328p-dip28': [{ label: 'VCC', accepts: ['5V'] }],
};

const POWER_HINT: Partial<Record<PartId, string>> = {
  'arduino-uno-r3':
    'Arduino Uno belum mendapat daya: colokkan adaptor USB 5V ke soket USB, atau sambungkan 5V ke pin 5V (atau 7–12V ke pin Vin) beserta GND.',
  'esp32-devkit-v1': 'ESP32 belum mendapat daya: colokkan adaptor USB 5V ke soket micro-USB, atau sambungkan 5V ke pin VIN beserta GND.',
  'rpi4-b': 'Raspberry Pi belum mendapat daya: colokkan adaptor USB-C 5V ke soket USB-C, atau sambungkan 5V ke pin 5V beserta GND.',
  'atmega328p-dip28': 'ATmega328P tidak mendapat catu daya: sambungkan VCC (pin 7) ke 5V dan GND (pin 8) ke GND.',
};

/** Board yang memerlukan pemeriksaan daya. */
export const NEEDS_POWER = new Set<PartId>(Object.keys(HEADER_INPUTS) as PartId[]);

/**
 * Regulator 78M05 di modul L298N (jumper 5V-EN terpasang) mengeluarkan 5V di pin 5V
 * bila 12V dan GND modul mendapat baterai (± 7V ke atas). Mengembalikan id L298N yang aktif.
 */
export function regulatedL298n(c: Circuit, n: Netlist): string[] {
  const batteries = c.parts.filter((p) => SUPPLY[p.type]?.volts === 'VIN');
  return c.parts
    .filter((p) => p.type === 'l298n')
    .filter((d) =>
      batteries.some((b) => {
        const s = SUPPLY[b.type]!;
        return n.netOf({ part: d.id, pin: '12V' }) === n.netOf({ part: b.id, pin: s.high }) && n.netOf({ part: d.id, pin: 'GND' }) === n.netOf({ part: b.id, pin: s.low });
      }),
    )
    .map((d) => d.id);
}

function nets(n: Netlist, refs: PinRef[]): Set<number> {
  return new Set(refs.map((r) => n.netOf(r)));
}

/**
 * Board mendapat daya bila soket USB-nya tersambung ke adaptor USB, atau bila pin masukan
 * dayanya menerima sumber bertegangan yang cocok dan GND board tersambung ke − sumber itu.
 * Hanya topologi yang dilihat: sumber daya selalu menyala.
 */
export function isBoardPowered(c: Circuit, boardId: string, n: Netlist): boolean {
  const board = c.parts.find((p) => p.id === boardId);
  if (!board) return false;
  const inputs = HEADER_INPUTS[board.type];
  if (!inputs) return true;
  const def = getPart(board.type);
  const usbPlugs = nets(
    n,
    c.parts.filter((p) => p.type === 'usb-power').map((p) => ({ part: p.id, pin: 'USB' })),
  );
  const usb = def.pins.find((p) => p.kind === 'usb');
  if (usb && usbPlugs.has(n.netOf({ part: boardId, pin: usb.id }))) return true;

  const grounds = nets(
    n,
    def.pins.filter((p) => p.kind === 'ground').map((p) => ({ part: boardId, pin: p.id })),
  );
  const sources = [
    ...c.parts.flatMap((p) => (SUPPLY[p.type] ? [{ id: p.id, ...SUPPLY[p.type]! }] : [])),
    ...regulatedL298n(c, n).map((id) => ({ id, high: '5V', low: 'GND', volts: '5V' as Voltage })),
  ];
  for (const s of sources) {
    const part = { id: s.id };
    if (!grounds.has(n.netOf({ part: part.id, pin: s.low }))) continue;
    const high = n.netOf({ part: part.id, pin: s.high });
    for (const input of inputs) {
      if (!input.accepts.includes(s.volts)) continue;
      const pins = def.pins.filter((p) => p.label === input.label);
      if (pins.some((p) => n.netOf({ part: boardId, pin: p.id }) === high)) return true;
    }
  }
  return false;
}

export function powerHint(type: PartId): string {
  return POWER_HINT[type] ?? 'Board belum mendapat daya.';
}
