// Alat bantu tes perilaku proyek: menjalankan sketch di mesin simulator tiap board.
import type { PrefData } from '../../src/sim/prefs';
import { readFileSync } from 'node:fs';
import { compile } from '../../compiler/compile.mjs';
import { loadProject } from '../../src/lib/loadProject';
import { SimBus } from '../../src/sim/bus';
import { MemoryInputs } from '../../src/sim/inputs';
import { VirtualClock } from '../../src/sim/clock';
import { createEsp32, runFor } from '../../src/sim/esp32/runtime';
import { createAvr } from '../../src/sim/avr/runtime';
import { createPi } from '../../src/sim/pi/runtime';
import type { SimEvent } from '../../src/sim/protocol';
import type { Circuit } from '../../src/circuit/types';

export const serialOf = (events: SimEvent[]) => events.flatMap((e) => (e.t === 'serial' ? [e.text] : [])).join('');
export const btOf = (events: SimEvent[]) => events.flatMap((e) => (e.t === 'bt' ? [e.text] : [])).join('');

export async function bootUno(slug: string) {
  const p = await loadProject(slug);
  return bootUnoSource(p.sketch, p.circuit);
}

/** Menjalankan kode Uno sembarang di rangkaian tertentu (board id "uno"). */
export async function bootUnoSource(sketch: string, circuit: Circuit) {
  const r = await compile('uno', sketch);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const inputs = new MemoryInputs();
  const bus = new SimBus(circuit, 'uno');
  const events: SimEvent[] = [];
  const engine = createAvr(new TextDecoder().decode(r.data), { inputs, bus, emit: (e) => events.push(e) }, 'uno');
  let elapsed = 0;
  return { inputs, bus, events, now: () => elapsed, run: (ms: number) => { engine.run(ms); elapsed += ms; } };
}

/** Menjalankan hex ATmega328P hasil precompile di rangkaian aslinya. */
export function bootAtmega(slug: string) {
  const hex = readFileSync(`public/compiled/${slug}.hex`, 'utf8');
  const circuit = JSON.parse(readFileSync(`src/content/projects/${slug}/circuit.json`, 'utf8')) as Circuit;
  const inputs = new MemoryInputs();
  const bus = new SimBus(circuit, 'mcu');
  const errors: string[] = [];
  const engine = createAvr(hex, { inputs, bus, emit: (e) => { if (e.t === 'error') errors.push(e.message); } }, 'atmega328p');
  return { inputs, bus, errors, run: (ms: number) => engine.run(ms) };
}

/** `second`: jalankan program board kedua (ESP32) dari proyek dua board. */
export async function bootEsp(slug: string, second = false, prefs?: PrefData) {
  const p = await loadProject(slug);
  const src = second ? p.sketch2 : p.sketch;
  if (src === undefined) throw new Error(`${slug} tidak punya program board kedua`);
  return bootEspSource(src, p.circuit, prefs);
}

/** Menjalankan kode ESP32 sembarang di rangkaian tertentu (board id "esp"). */
export async function bootEspSource(src: string, circuit: Circuit, prefs?: PrefData) {
  const r = await compile('esp32', src);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const clock = new VirtualClock();
  const inputs = new MemoryInputs();
  const bus = new SimBus(circuit, 'esp');
  const events: SimEvent[] = [];
  const engine = await createEsp32(r.data, { clock, inputs, bus, emit: (e) => events.push(e), prefs });
  return { clock, inputs, bus, events, now: () => clock.nowUs() / 1000, run: (ms: number) => runFor(engine, ms, clock) };
}

export async function runPi(slug: string, ms: number, prepare?: (inputs: MemoryInputs, clock: VirtualClock) => void) {
  const p = await loadProject(slug);
  return runPiSource(p.sketch, p.circuit, ms, prepare);
}

/** Menjalankan program Python sembarang di rangkaian tertentu (board id "pi"). */
export async function runPiSource(source: string, circuit: Circuit, ms: number, prepare?: (inputs: MemoryInputs, clock: VirtualClock) => void) {
  const p = { sketch: source, circuit };
  const clock = new VirtualClock();
  const inputs = new MemoryInputs();
  const bus = new SimBus(p.circuit, 'pi');
  prepare?.(inputs, clock);
  const events: SimEvent[] = [];
  const pi = await createPi({ clock, inputs, bus, emit: (e) => events.push(e) });
  await pi.run(p.sketch, { untilUs: ms * 1000 });
  return { bus, serial: serialOf(events), errors: events.filter((e) => e.t === 'error') };
}

/** Banyaknya perubahan 0 → 1 di pin dalam rentang waktu (dicuplik tiap 5 ms). */
export function risingEdges(bus: SimBus, pin: string, fromMs: number, toMs: number): number {
  let n = 0;
  let prev = bus.levelAt(pin, fromMs * 1000);
  for (let t = fromMs + 5; t <= toMs; t += 5) {
    const v = bus.levelAt(pin, t * 1000);
    if (v === 1 && prev !== 1) n++;
    prev = v;
  }
  return n;
}

export const servoAngle = (bus: SimBus, us: number) => bus.models.partStates(us).servo.servoAngle as number;

