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
  'rgb-led': ['R', 'G', 'B'],
  'seven-seg': ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'],
  relay: ['IN'],
  stepper: ['IN1', 'IN2', 'IN3', 'IN4'],
  rc522: ['SDA', 'SCK', 'MOSI', 'RST'],
};

/** Keluaran modul yang level tegangannya mengikuti pin catu modul. */
const SUPPLY_LEVEL_OUTPUTS: Partial<Record<PartId, { pins: string[]; vcc: string }>> = {
  dht22: { pins: ['DATA'], vcc: 'VCC' },
  'ldr-module': { pins: ['DO', 'AO'], vcc: 'VCC' },
  joystick: { pins: ['VRx', 'VRy'], vcc: '5V' },
  'soil-moisture': { pins: ['DO', 'AO'], vcc: 'VCC' },
  mq2: { pins: ['DO', 'AO'], vcc: 'VCC' },
  flame: { pins: ['DO', 'AO'], vcc: 'VCC' },
  rain: { pins: ['DO', 'AO'], vcc: 'VCC' },
  'water-level': { pins: ['S'], vcc: 'VCC' },
  ds18b20: { pins: ['DAT'], vcc: 'VCC' },
  // Pull-up modul ke VCC: modul 5V menaikkan SDA/SCL/CLK/DIO ke 5V.
  oled: { pins: ['SDA', 'SCL'], vcc: 'VCC' },
  rtc: { pins: ['SDA', 'SCL'], vcc: 'VCC' },
  tm1637: { pins: ['CLK', 'DIO'], vcc: 'VCC' },
  'line-sensor-5': { pins: ['S1', 'S2', 'S3', 'S4', 'S5'], vcc: 'VCC' },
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

/** Net ini mendapat catu 5V (pin 5V/VIN board, modul catu 5V, atau baterai). */
function isFiveVoltNet(ctx: Ctx, net: number): boolean {
  return ctx.n.nets[net].some((ref) => {
    const p = ctx.part(ref.part);
    if (p.type === 'power-5v') return ref.pin === '5V';
    if (p.type === 'battery-2x18650') return ref.pin === 'P';
    const pin = ctx.pin(ref);
    return isBoard(p) && pin.kind === 'power' && (pin.voltage === '5V' || pin.voltage === 'VIN');
  });
}

/** Pin catu komponen yang hanya tahan 3.3V. */
const SUPPLY_3V3_ONLY: Partial<Record<PartId, string>> = { rc522: '3V3' };

function fiveVoltSupply(ctx: Ctx): Warning[] {
  return ctx.c.parts.flatMap((p) => {
    const pin = SUPPLY_3V3_ONLY[p.type];
    const ref = pin ? { part: p.id, pin } : undefined;
    if (!ref || !isFiveVoltNet(ctx, ctx.n.netOf(ref))) return [];
    return [{
      rule: '5v-into-3v3' as const,
      refs: [ref],
      message: `${getPart(p.type).name} hanya tahan catu 3.3V, padahal pin 3.3V-nya tersambung ke 5V. Pindahkan kabelnya ke pin 3V3 board.`,
    }];
  });
}

function fiveVolt(ctx: Ctx): Warning[] {
  const pins = boardPins(ctx, (b, pin) => LOGIC_3V3.includes(b.type) && pin.kind === 'gpio');
  return pins.flatMap((ref) => {
    const here = new Set([ctx.n.netOf(ref)]);
    const board = getPart(ctx.part(ref.part).type).name.split(' ')[0];
    const echoes = partPinsIn(ctx, here, { 'hc-sr04': ['ECHO'] });
    if (echoes.length) {
      return [{
        rule: '5v-into-3v3' as const,
        refs: [ref, ...echoes],
        message: `ECHO HC-SR04 mengeluarkan 5V, padahal ${label(ctx, ref)} ${board} hanya tahan 3.3V. Pasang pembagi tegangan 1k/2k.`,
      }];
    }
    const outs = ctx.c.parts.flatMap((p) => {
      const spec = SUPPLY_LEVEL_OUTPUTS[p.type];
      if (!spec || !isFiveVoltNet(ctx, ctx.n.netOf({ part: p.id, pin: spec.vcc }))) return [];
      return spec.pins.map((pin) => ({ part: p.id, pin })).filter((r) => here.has(ctx.n.netOf(r)));
    });
    if (!outs.length) return [];
    const name = getPart(ctx.part(outs[0].part).type).name;
    return [{
      rule: '5v-into-3v3' as const,
      refs: [ref, ...outs],
      message: `${name} diberi catu 5V sehingga sinyalnya juga 5V, padahal ${label(ctx, ref)} ${board} hanya tahan 3.3V. Ambil catu modul dari pin 3V3.`,
    }];
  });
}

/** Pasangan anoda–katoda tiap LED di dalam part. */
const LED_PAIRS: Partial<Record<PartId, [string, string][]>> = {
  'led-5mm': [['A', 'K']],
  'rgb-led': [['R', 'K'], ['G', 'K'], ['B', 'K']],
  'seven-seg': ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'].map((s): [string, string] => [s, 'COM1']),
};

function ledResistor(ctx: Ctx): Warning[] {
  const resistorNets = new Set(ctx.n.resistorEdges.flat());
  return ctx.c.parts
    .flatMap((p) => (LED_PAIRS[p.type] ?? []).map(([an, ka]) => ({ p, an, ka })))
    .flatMap(({ p, an, ka }) => {
      const a = { part: p.id, pin: an };
      const k = { part: p.id, pin: ka };
      const connected = [a, k].every((ref) => ctx.n.nets[ctx.n.netOf(ref)].length > 1);
      const limited = [a, k].some((ref) => resistorNets.has(ctx.n.netOf(ref)));
      if (!connected || limited) return [];
      return [{
        rule: 'led-no-resistor' as const,
        refs: [a, k],
        message:
          p.type === 'led-5mm'
            ? 'LED dipasang tanpa resistor. Arusnya tidak dibatasi sehingga LED atau pin board bisa rusak. Pasang resistor 220 Ω seri dengan LED.'
            : `Kaki ${an} ${getPart(p.type).name} dipasang tanpa resistor. Pasang resistor 220 Ω seri di setiap kaki warna/ruas.`,
      }];
    });
}

/** Masukan CMOS murni tanpa pull-up/pull-down: tidak mengubah level strapping pin saat boot. */
const STRAPPING_SAFE: PartId[] = ['rc522'];
const STRAPPING_LOADS = Object.fromEntries(Object.entries(LOAD_INPUTS).filter(([type]) => !STRAPPING_SAFE.includes(type as PartId))) as typeof LOAD_INPUTS;

function strapping(ctx: Ctx): Warning[] {
  const pins = boardPins(ctx, (b, pin) => b.type === 'esp32-devkit-v1' && /^Strapping/.test(pin.warn ?? ''));
  return pins.flatMap((ref) => {
    const loads = partPinsIn(ctx, reach(ctx, ctx.n.netOf(ref)), STRAPPING_LOADS);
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
    .filter((p) => p.type === 'l298n' || p.type === 'stepper')
    .flatMap((p) => {
      const gnd = { part: p.id, pin: 'GND' };
      const name = p.type === 'l298n' ? 'L298N' : 'driver ULN2003';
      const controlled = ['IN1', 'IN2', 'IN3', 'IN4'].some((pin) => ctx.n.nets[ctx.n.netOf({ part: p.id, pin })].length > 1);
      if (!controlled || boardGnd.has(ctx.n.netOf(gnd))) return [];
      return [{
        rule: 'no-common-ground' as const,
        refs: [gnd],
        message: `GND ${name} belum disatukan dengan GND board. Tanpa ground bersama, sinyal IN tidak punya acuan dan motor bergerak acak. Sambungkan GND ${name} ke GND board.`,
      }];
    });
}

function powerFromBoard(ctx: Ctx): Warning[] {
  const sources = new Set(
    boardPins(ctx, (b, pin) => POWER_SOURCE_BOARDS.includes(b.type) && pin.kind === 'power').map((ref) => ctx.n.netOf(ref)),
  );
  const loads = partPinsIn(ctx, sources, { sg90: ['5V'], l298n: ['12V'], stepper: ['VCC'] });
  return loads.map((ref) => ({
    rule: 'servo-from-board' as const,
    refs: [ref],
    message:
      ref.pin === '12V'
        ? 'Catu motor L298N diambil dari pin board. Arus motor (ratusan mA sampai 1 A lebih) melebihi kemampuan pin itu. Pakai baterai terpisah, mis. 2×18650.'
        : ref.pin === 'VCC'
          ? 'Motor stepper diberi daya dari pin 5V board. 28BYJ-48 menarik ± 240 mA terus-menerus; board bisa panas atau reset. Lebih aman pakai catu 5V terpisah dengan GND disatukan.'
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
  return [...inputOnly(ctx), ...fiveVolt(ctx), ...fiveVoltSupply(ctx), ...ledResistor(ctx), ...strapping(ctx), ...commonGround(ctx), ...powerFromBoard(ctx), ...noPower(ctx)];
}
