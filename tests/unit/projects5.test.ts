// @vitest-environment node
// Proyek tambahan RK-072–079: dua untuk setiap board.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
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

const serialOf = (events: SimEvent[]) => events.flatMap((e) => (e.t === 'serial' ? [e.text] : [])).join('');
const btOf = (events: SimEvent[]) => events.flatMap((e) => (e.t === 'bt' ? [e.text] : [])).join('');

async function bootUno(slug: string) {
  const p = await loadProject(slug);
  const r = await compile('uno', p.sketch);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const inputs = new MemoryInputs();
  const bus = new SimBus(p.circuit, 'uno');
  const events: SimEvent[] = [];
  const engine = createAvr(new TextDecoder().decode(r.data), { inputs, bus, emit: (e) => events.push(e) }, 'uno');
  return { inputs, bus, events, run: (ms: number) => engine.run(ms) };
}

/** Menjalankan hex ATmega328P hasil precompile di rangkaian aslinya. */
function bootAtmega(slug: string) {
  const hex = readFileSync(`public/compiled/${slug}.hex`, 'utf8');
  const circuit = JSON.parse(readFileSync(`src/content/projects/${slug}/circuit.json`, 'utf8')) as Circuit;
  const inputs = new MemoryInputs();
  const bus = new SimBus(circuit, 'mcu');
  const errors: string[] = [];
  const engine = createAvr(hex, { inputs, bus, emit: (e) => { if (e.t === 'error') errors.push(e.message); } }, 'atmega328p');
  return { inputs, bus, errors, run: (ms: number) => engine.run(ms) };
}

async function bootEsp(slug: string) {
  const p = await loadProject(slug);
  const r = await compile('esp32', p.sketch);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const clock = new VirtualClock();
  const inputs = new MemoryInputs();
  const bus = new SimBus(p.circuit, 'esp');
  const events: SimEvent[] = [];
  const engine = await createEsp32(r.data, { clock, inputs, bus, emit: (e) => events.push(e) });
  return { clock, inputs, bus, events, run: (ms: number) => runFor(engine, ms, clock) };
}

async function runPi(slug: string, ms: number, prepare?: (inputs: MemoryInputs, clock: VirtualClock) => void) {
  const p = await loadProject(slug);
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
function risingEdges(bus: SimBus, pin: string, fromMs: number, toMs: number): number {
  let n = 0;
  let prev = bus.levelAt(pin, fromMs * 1000);
  for (let t = fromMs + 5; t <= toMs; t += 5) {
    const v = bus.levelAt(pin, t * 1000);
    if (v === 1 && prev !== 1) n++;
    prev = v;
  }
  return n;
}

const servoAngle = (bus: SimBus, us: number) => bus.models.partStates(us).servo.servoAngle as number;

describe('Arduino Uno: RK-072 dan RK-073', () => {
  test('RK-072: tiga tekanan naik lalu satu turun → terang 2/5', async () => {
    const s = await bootUno('rk-072');
    s.run(100);
    const tekan = (btn: string) => {
      s.inputs.setPressed(btn, true);
      s.run(100);
      s.inputs.setPressed(btn, false);
      s.run(100);
    };
    tekan('naik');
    tekan('naik');
    tekan('naik');
    expect(serialOf(s.events)).toContain('Terang: 3/5');
    expect(s.bus.pins.get('D9')?.pwm?.duty).toBeCloseTo(153 / 255, 1);
    tekan('turun');
    expect(serialOf(s.events)).toMatch(/Terang: 2\/5\s*$/);
    expect(s.bus.pins.get('D9')?.pwm?.duty).toBeCloseTo(102 / 255, 1);
  }, 60_000);

  test('RK-073: kalibrasi 200 cm, lalu kepala di 40 cm → tinggi ± 160 cm', async () => {
    const s = await bootUno('rk-073');
    s.inputs.setValue('hc', 200);
    s.run(300);
    s.inputs.setPressed('btn', true);
    s.run(200);
    s.inputs.setPressed('btn', false);
    expect(serialOf(s.events)).toMatch(/Kalibrasi: sensor (199|200|201) cm/);
    s.inputs.setValue('hc', 40);
    s.run(500);
    expect(serialOf(s.events)).toMatch(/Tinggi badan: 1(59|60|61) cm/);
    expect(serialOf(s.events).match(/Tinggi badan/g)).toHaveLength(1);
  }, 60_000);
});

describe('ESP32: RK-074 dan RK-075', () => {
  test('RK-074: j → jarak dikirim, LED menyala untuk benda dekat, a → kiriman otomatis', async () => {
    const s = await bootEsp('rk-074');
    s.inputs.setValue('hc', 10);
    s.run(200);
    s.inputs.push('bt', 'j');
    s.run(200);
    expect(btOf(s.events)).toMatch(/Jarak: (9|10|11) cm/);
    expect(s.bus.level('R-D4')).toBe(1);
    s.inputs.push('bt', 'a');
    s.inputs.setValue('hc', 80);
    s.run(3100);
    expect(btOf(s.events)).toContain('Mode otomatis: nyala');
    expect(btOf(s.events).match(/Jarak: (79|80|81) cm/g)?.length).toBeGreaterThanOrEqual(3);
    expect(s.bus.level('R-D4')).toBe(0);
  }, 120_000);

  test('RK-075: kirim 45 → servo 45°, kirim 999 → dibatasi 180°', async () => {
    const s = await bootEsp('rk-075');
    s.run(200);
    s.inputs.push('bt', '45\n');
    s.run(300);
    expect(btOf(s.events)).toContain('Servo ke 45 derajat');
    expect(servoAngle(s.bus, s.clock.nowUs())).toBeCloseTo(45, -1);
    s.inputs.push('bt', '999\n');
    s.run(300);
    expect(btOf(s.events)).toContain('Servo ke 180 derajat');
    expect(servoAngle(s.bus, s.clock.nowUs())).toBeGreaterThan(170);
  }, 120_000);
});

describe('ATmega328P: RK-076 dan RK-077', () => {
  test('RK-076: kedip pelan 1 Hz, setelah tombol ditekan kedip cepat 5 Hz', () => {
    const s = bootAtmega('rk-076');
    s.run(2000);
    expect(risingEdges(s.bus, 'P15', 0, 2000)).toBe(2);
    s.inputs.setPressed('btn', true);
    s.run(100);
    s.inputs.setPressed('btn', false);
    s.run(1900);
    expect(risingEdges(s.bus, 'P15', 3000, 4000)).toBe(5);
    expect(s.errors).toEqual([]);
  }, 120_000);

  test('RK-077: buzzer bergetar, LED merah lalu biru bergantian', () => {
    const s = bootAtmega('rk-077');
    s.run(1500);
    expect(s.errors).toEqual([]);
    const getar = s.bus.history.filter((h) => h.pin === 'P17' && h.level === 1 && h.t < 100_000).length;
    expect(getar).toBeGreaterThanOrEqual(40); // nada awal 500 Hz → ± 50 getaran per 100 ms
    expect([s.bus.levelAt('P15', 50_000), s.bus.levelAt('P16', 50_000)]).toEqual([1, 0]);
    const biru = Array.from({ length: 300 }, (_, i) => i * 5_000).find((t) => s.bus.levelAt('P16', t) === 1);
    expect(biru).toBeDefined();
    expect(s.bus.levelAt('P15', biru!)).toBe(0);
  }, 120_000);
});

describe('Raspberry Pi: RK-078 dan RK-079', () => {
  test('RK-078: satu tekanan → hitung mundur 5 detik, lalu buzzer tiga kali', async () => {
    const s = await runPi('rk-078', 10_500, (inputs, clock) => {
      inputs.pressed = () => (clock.nowUs() >= 300_000 && clock.nowUs() < 400_000 ? new Set(['btn']) : new Set<string>());
    });
    expect(s.errors).toEqual([]);
    expect(s.serial).toContain('Timer: 5 detik');
    expect(s.serial).toContain('Sisa 0 detik');
    expect(s.serial).toContain('Waktu habis!');
    expect(s.bus.history.filter((h) => h.pin === 'P12' && h.level === 1).length).toBe(5);
    expect(s.bus.history.filter((h) => h.pin === 'P22' && h.level === 1).length).toBe(3);
  }, 120_000);

  test('RK-079: 50 cm → jarum 180°, 5 cm → jarum 0°', async () => {
    const jauh = await runPi('rk-079', 1000, (inputs) => inputs.setValue('hc', 50));
    expect(jauh.errors).toEqual([]);
    expect(jauh.serial).toMatch(/jarum 1[78]\d derajat/);
    expect(servoAngle(jauh.bus, 1_000_000)).toBeGreaterThan(165);
    const dekat = await runPi('rk-079', 1000, (inputs) => inputs.setValue('hc', 5));
    expect(dekat.serial).toMatch(/jarum \d derajat/);
    expect(servoAngle(dekat.bus, 1_000_000)).toBeLessThan(15);
  }, 120_000);
});
