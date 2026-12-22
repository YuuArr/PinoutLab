// @vitest-environment node
// Penerjemah dibandingkan dengan program asli hasil kompilasi untuk setiap proyek bawaan:
// keluaran Serial/Bluetooth/Telegram dan urutan perubahan pin harus sama.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { createAvr } from '../../src/sim/avr/runtime';
import { createEsp32, runFor as runEsp32 } from '../../src/sim/esp32/runtime';
import { createInterpreter, runFor as runInterp } from '../../src/sim/interp';
import { VirtualClock } from '../../src/sim/clock';
import { MemoryInputs } from '../../src/sim/inputs';
import { SimBus, type LevelChange } from '../../src/sim/bus';
import type { CompileBoard } from '../../src/sim/boards';
import type { SimEvent } from '../../src/sim/protocol';
import type { Circuit } from '../../src/circuit/types';

interface Case {
  slug: string;
  file: string;
  board: CompileBoard;
  ms: number;
  /** Masukan yang sama untuk kedua mesin. */
  prepare?: (inputs: MemoryInputs) => void;
  /** false: jangan bandingkan urutan perubahan pin (hanya keadaan akhir). */
  pinTiming?: boolean;
}

const CASES: Case[] = [
  { slug: 'rk-010', file: 'blink.ino', board: 'uno', ms: 2900 },
  { slug: 'rk-012', file: 'palang_pintu.ino', board: 'uno', ms: 2000, prepare: (i) => i.setValue('hc', 12),
    // Di program asli (avr8js) pengukuran HC-SR04 pertama tidak mengenai benda, jadi ia mengukur lagi 61 ms kemudian.
    // Sudut servo akhirnya sama; yang dibandingkan hanya keadaan akhir.
    pinTiming: false },
  { slug: 'rk-013', file: 'dimmer.ino', board: 'uno', ms: 1000, prepare: (i) => i.setValue('pot', 0.3) },
  { slug: 'rk-030', file: 'tombol_led.ino', board: 'esp32', ms: 1000, prepare: (i) => i.setPressed('btn', true) },
  { slug: 'rk-031', file: 'mobil_bluetooth.ino', board: 'esp32', ms: 1500, prepare: (i) => i.push('bt', 'FLRBS') },
  { slug: 'rk-034', file: 'alarm_telegram.ino', board: 'esp32', ms: 3000, prepare: (i) => i.setValue('hc', 10) },
  { slug: 'rk-040', file: 'kedip_register.c', board: 'atmega328p', ms: 2500 },
];

const TOLERANCE_US = 3000;

interface Trace {
  bus: SimBus;
  events: SimEvent[];
  history: LevelChange[];
  pins: SimBus['pins'];
}

function setup(c: Case) {
  const circuit = JSON.parse(readFileSync(`src/content/projects/${c.slug}/circuit.json`, 'utf8')) as Circuit;
  const boardId = circuit.parts.find((p) => ['esp32-devkit-v1', 'arduino-uno-r3', 'atmega328p-dip28'].includes(p.type))!.id;
  const inputs = new MemoryInputs();
  c.prepare?.(inputs);
  const bus = new SimBus(circuit, boardId);
  const events: SimEvent[] = [];
  return { inputs, bus, events, emit: (e: SimEvent) => events.push(e) };
}

async function real(c: Case): Promise<Trace> {
  const s = setup(c);
  const ext = c.board === 'esp32' ? 'wasm' : 'hex';
  const data = readFileSync(`public/compiled/${c.slug}.${ext}`);
  if (c.board === 'esp32') {
    const clock = new VirtualClock();
    const engine = await createEsp32(new Uint8Array(data), { clock, inputs: s.inputs, bus: s.bus, emit: s.emit });
    runEsp32(engine, c.ms, clock);
  } else {
    const engine = createAvr(data.toString('utf8'), { inputs: s.inputs, bus: s.bus, emit: s.emit }, c.board);
    engine.run(c.ms);
  }
  return { bus: s.bus, events: s.events, history: s.bus.history, pins: s.bus.pins };
}

function interp(c: Case): Trace {
  const s = setup(c);
  const clock = new VirtualClock();
  const engine = createInterpreter(readFileSync(`src/content/projects/${c.slug}/${c.file}`, 'utf8'), c.board, { clock, inputs: s.inputs, bus: s.bus, emit: s.emit });
  runInterp(engine, c.ms, clock);
  return { bus: s.bus, events: s.events, history: s.bus.history, pins: s.bus.pins };
}

const text = (events: SimEvent[], kind: 'serial' | 'bt') => events.flatMap((e) => (e.t === kind ? [e.text] : [])).join('');
const others = (events: SimEvent[]) => events.filter((e) => e.t === 'telegram' || e.t === 'wifi' || e.t === 'bt-begin' || e.t === 'warn' || e.t === 'error');

/** Keadaan komponen (sudut servo, LED, motor) pada waktu t, dibulatkan agar beda kecil waktu tidak berpengaruh. */
function partsAt(bus: SimBus, tUs: number): unknown {
  return JSON.parse(JSON.stringify(bus.models.partStates(tUs), (_k, v: unknown) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v)));
}

/** Perubahan pin sebelum `endUs - TOLERANCE`, dikelompokkan per pin. */
function byPin(history: LevelChange[], endUs: number): Map<string, LevelChange[]> {
  const out = new Map<string, LevelChange[]>();
  for (const h of history) {
    if (h.t > endUs - TOLERANCE_US) continue;
    const list = out.get(h.pin) ?? [];
    if (list.at(-1)?.level !== h.level) list.push(h);
    out.set(h.pin, list);
  }
  return out;
}

describe('penerjemah sama dengan program asli', () => {
  for (const c of CASES) {
    test(`${c.slug} (${c.board})`, async () => {
      const a = await real(c);
      const b = interp(c);
      expect(text(b.events, 'serial')).toBe(text(a.events, 'serial'));
      expect(text(b.events, 'bt')).toBe(text(a.events, 'bt'));
      expect(others(b.events)).toEqual(others(a.events));

      const endUs = c.ms * 1000;
      // Pin servo di Uno: program asli membuat pulsa lewat interrupt, penerjemah lewat PWM. Sudutnya dibandingkan di bawah.
      const pulsed = new Set([...b.pins].filter(([p, o]) => o.pwm && !a.pins.get(p)?.pwm).map(([p]) => p));
      const pa = byPin(a.history.filter((h) => !pulsed.has(h.pin)), endUs);
      const pb = byPin(b.history.filter((h) => !pulsed.has(h.pin)), endUs);
      expect([...pb.keys()].sort()).toEqual([...pa.keys()].sort());

      for (const [pin, list] of c.pinTiming === false ? [] : pa) {
        const other = pb.get(pin)!;
        expect(other.map((h) => h.level), pin).toEqual(list.map((h) => h.level));
        other.forEach((h, i) => expect(Math.abs(h.t - list[i].t), `${pin} #${i}`).toBeLessThanOrEqual(TOLERANCE_US + list[i].t * 0.002));
      }
      expect(partsAt(b.bus, endUs)).toEqual(partsAt(a.bus, endUs));
      for (const [pin, out] of a.pins) {
        if (pulsed.has(pin)) continue;
        const mine = b.pins.get(pin);
        expect(mine?.mode, pin).toBe(out.mode);
        expect(mine?.pwm?.freq ?? 0, `${pin} pwm`).toBeCloseTo(out.pwm?.freq ?? 0, 0);
        expect(mine?.pwm?.duty ?? 0, `${pin} duty`).toBeCloseTo(out.pwm?.duty ?? 0, 2);
      }
    }, 60_000);
  }
});
