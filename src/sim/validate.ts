import type { Circuit, PinRef, PlacedPart } from '../circuit/types';
import type { PartId, PinDef } from '../geometry/types';
import { findPin, getPart } from '../parts/registry';
import { buildNetlist, type Netlist } from './netlist';
import { isBoardPowered, NEEDS_POWER, powerHint } from './power';

export type RuleId = 'input-only-output' | '5v-into-3v3' | 'led-no-resistor' | 'strapping-load' | 'no-common-ground' | 'servo-from-board' | 'no-power';

export interface Warning {
  rule: RuleId;
  message: string;
  refs: PinRef[];
}

export const BOARD_TYPES: PartId[] = ['esp32-devkit-v1', 'arduino-uno-r3', 'atmega328p-dip28', 'rpi4-b'];
/** Board yang pin GPIO-nya hanya tahan 3.3V. */
const LOGIC_3V3: PartId[] = ['esp32-devkit-v1', 'rpi4-b'];
/** Board yang pin 5V/3V3/VIN-nya menjadi sumber arus (bukan masukan catu seperti VCC chip). */
const POWER_SOURCE_BOARDS: PartId[] = ['esp32-devkit-v1', 'arduino-uno-r3', 'rpi4-b'];

/** Pin komponen yang menerima sinyal dari board (beban). */
const LOAD_INPUTS: Partial<Record<PartId, string[]>> = {
  'led-5mm': ['A', 'K'],
  l298n: ['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB'],
  sg90: ['SIG'],
  buzzer: ['P'],
  'hc-sr04': ['TRIG'],
};

interface Ctx {
  c: Circuit;
  n: Netlist;
  part: (id: string) => PlacedPart;
  pin: (ref: PinRef) => PinDef;
}

const isBoard = (p: PlacedPart) => BOARD_TYPES.includes(p.type);
const label = (ctx: Ctx, ref: PinRef) => ctx.pin(ref).label || ref.pin;

function boardPins(ctx: Ctx, filter: (board: PlacedPart, pin: PinDef) => boolean): PinRef[] {
  return ctx.c.parts.filter(isBoard).flatMap((b) =>
    getPart(b.type)
      .pins.filter((pin) => filter(b, pin))
      .map((pin) => ({ part: b.id, pin: pin.id })),
  );
}

/** Net yang sama, ditambah net di seberang satu resistor. */
function reach(ctx: Ctx, net: number): Set<number> {
  const out = new Set([net]);
  for (const [a, b] of ctx.n.resistorEdges) {
    if (a === net) out.add(b);
    if (b === net) out.add(a);
  }
  return out;
}

function partPinsIn(ctx: Ctx, nets: Set<number>, wanted: Partial<Record<PartId, string[]>>): PinRef[] {
  return ctx.c.parts.flatMap((p) =>
    (wanted[p.type] ?? []).map((pin) => ({ part: p.id, pin })).filter((ref) => nets.has(ctx.n.netOf(ref))),
  );
}

function inputOnly(ctx: Ctx): Warning[] {
  const pins = boardPins(ctx, (b, pin) => b.type === 'esp32-devkit-v1' && /Input saja/.test(pin.warn ?? ''));
  return pins.flatMap((ref) => {
    const loads = partPinsIn(ctx, reach(ctx, ctx.n.netOf(ref)), LOAD_INPUTS);
    if (!loads.length) return [];
    const l = label(ctx, ref);
    return [{
      rule: 'input-only-output' as const,
      refs: [ref, ...loads],
      message: `${l} ESP32 hanya bisa sebagai input, jadi tidak bisa menyalakan ${getPart(ctx.part(loads[0].part).type).name}. Pindahkan ke pin lain, mis. D4.`,
    }];
  });
}

function fiveVolt(ctx: Ctx): Warning[] {
  const pins = boardPins(ctx, (b, pin) => LOGIC_3V3.includes(b.type) && pin.kind === 'gpio');
  return pins.flatMap((ref) => {
    const echoes = partPinsIn(ctx, new Set([ctx.n.netOf(ref)]), { 'hc-sr04': ['ECHO'] });
    if (!echoes.length) return [];
    const board = getPart(ctx.part(ref.part).type).name.split(' ')[0];
    return [{
      rule: '5v-into-3v3' as const,
      refs: [ref, ...echoes],
      message: `ECHO HC-SR04 mengeluarkan 5V, padahal ${label(ctx, ref)} ${board} hanya tahan 3.3V. Pasang pembagi tegangan 1k/2k.`,
    }];
  });
}

function ledResistor(ctx: Ctx): Warning[] {
  const resistorNets = new Set(ctx.n.resistorEdges.flat());
  return ctx.c.parts
    .filter((p) => p.type === 'led-5mm')
    .flatMap((p) => {
      const a = { part: p.id, pin: 'A' };
      const k = { part: p.id, pin: 'K' };
      const connected = [a, k].every((ref) => ctx.n.nets[ctx.n.netOf(ref)].length > 1);
      const limited = [a, k].some((ref) => resistorNets.has(ctx.n.netOf(ref)));
      if (!connected || limited) return [];
      return [{
        rule: 'led-no-resistor' as const,
        refs: [a, k],
        message: 'LED dipasang tanpa resistor. Arusnya tidak dibatasi sehingga LED atau pin board bisa rusak. Pasang resistor 220 Ω seri dengan LED.',
      }];
    });
}

function strapping(ctx: Ctx): Warning[] {
  const pins = boardPins(ctx, (b, pin) => b.type === 'esp32-devkit-v1' && /^Strapping/.test(pin.warn ?? ''));
  return pins.flatMap((ref) => {
    const loads = partPinsIn(ctx, reach(ctx, ctx.n.netOf(ref)), LOAD_INPUTS);
    if (!loads.length) return [];
    return [{
      rule: 'strapping-load' as const,
      refs: [ref, ...loads],
      message: `${label(ctx, ref)} adalah strapping pin: beban di pin ini bisa membuat ESP32 gagal boot atau masuk mode upload. Pilih pin lain bila bisa.`,
    }];
  });
}

function commonGround(ctx: Ctx): Warning[] {
  const boardGnd = new Set(boardPins(ctx, (_b, pin) => pin.kind === 'ground').map((ref) => ctx.n.netOf(ref)));
  return ctx.c.parts
    .filter((p) => p.type === 'l298n')
    .flatMap((p) => {
      const gnd = { part: p.id, pin: 'GND' };
      const controlled = ['IN1', 'IN2', 'IN3', 'IN4'].some((pin) => ctx.n.nets[ctx.n.netOf({ part: p.id, pin })].length > 1);
      if (!controlled || boardGnd.has(ctx.n.netOf(gnd))) return [];
      return [{
        rule: 'no-common-ground' as const,
        refs: [gnd],
        message: 'GND L298N belum disatukan dengan GND board. Tanpa ground bersama, sinyal IN tidak punya acuan dan motor bergerak acak. Sambungkan GND L298N ke GND board.',
      }];
    });
}

function powerFromBoard(ctx: Ctx): Warning[] {
  const sources = new Set(
    boardPins(ctx, (b, pin) => POWER_SOURCE_BOARDS.includes(b.type) && pin.kind === 'power').map((ref) => ctx.n.netOf(ref)),
  );
  const loads = partPinsIn(ctx, sources, { sg90: ['5V'], l298n: ['12V'] });
  return loads.map((ref) => ({
    rule: 'servo-from-board' as const,
    refs: [ref],
    message:
      ref.pin === '12V'
        ? 'Catu motor L298N diambil dari pin board. Arus motor (ratusan mA sampai 1 A lebih) melebihi kemampuan pin itu. Pakai baterai terpisah, mis. 2×18650.'
        : 'Servo diberi daya langsung dari pin 5V board. Untuk satu servo kecil biasanya masih jalan, tetapi arus saat bergerak bisa > 500 mA dan membuat board reset. Untuk lebih dari satu servo, pakai catu terpisah.',
  }));
}

/** Board tanpa sumber daya yang tersambung. */
function noPower(ctx: Ctx): Warning[] {
  return ctx.c.parts
    .filter((p) => NEEDS_POWER.has(p.type) && !isBoardPowered(ctx.c, p.id, ctx.n))
    .map((p) => ({ rule: 'no-power' as const, refs: [{ part: p.id, pin: getPart(p.type).pins.find((x) => x.kind === 'usb' || x.label === 'VCC')!.id }], message: powerHint(p.type) }));
}

export function validateWiring(c: Circuit): Warning[] {
  const n = buildNetlist(c);
  const part = (id: string) => {
    const p = c.parts.find((x) => x.id === id);
    if (!p) throw new Error(`Part "${id}" tidak ada di rangkaian.`);
    return p;
  };
  const ctx: Ctx = { c, n, part, pin: (ref) => findPin(getPart(part(ref.part).type), ref.pin) };
  return [...inputOnly(ctx), ...fiveVolt(ctx), ...ledResistor(ctx), ...strapping(ctx), ...commonGround(ctx), ...powerFromBoard(ctx), ...noPower(ctx)];
}
