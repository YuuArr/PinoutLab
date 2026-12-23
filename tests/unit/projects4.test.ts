// @vitest-environment node
// Proyek tambahan Uno (RK-025–027), ESP32 (RK-066–068), dan Raspberry Pi (RK-069–071).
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

const serialOf = (events: SimEvent[]) => events.flatMap((e) => (e.t === 'serial' ? [e.text] : [])).join('');

async function bootUno(slug: string) {
  const p = await loadProject(slug);
  const r = await compile('uno', p.sketch);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const inputs = new MemoryInputs();
  const bus = new SimBus(p.circuit, 'uno');
  const events: SimEvent[] = [];
  const engine = createAvr(new TextDecoder().decode(r.data), { inputs, bus, emit: (e) => events.push(e) }, 'uno');
  return { engine, inputs, bus, events, run: (ms: number) => engine.run(ms) };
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

/** Jalankan proyek Pi; `pressed` menentukan tombol yang ditekan pada setiap saat. */
async function runPi(slug: string, ms: number, pressed?: (bus: SimBus, tUs: number) => string[]) {
  const p = await loadProject(slug);
  const clock = new VirtualClock();
  const inputs = new MemoryInputs();
  const bus = new SimBus(p.circuit, 'pi');
  if (pressed) inputs.pressed = () => new Set(pressed(bus, clock.nowUs()));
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

describe('proyek Arduino Uno tambahan', () => {
  test('RK-025 metronom: potensiometer 50% → ± 120 BPM, LED dan buzzer berdetak tiap ± 500 ms', async () => {
    const s = await bootUno('rk-025');
    s.inputs.setValue('pot', 0.5);
    s.run(3100);
    expect(serialOf(s.events)).toMatch(/Tempo: 1(19|20) BPM/);
    expect(risingEdges(s.bus, 'D13', 0, 3000)).toBe(6);
    expect(risingEdges(s.bus, 'D8', 0, 3000)).toBe(6);
  }, 120_000);

  test('RK-026 stopwatch: tekan, tunggu ± 2 detik, tekan lagi → waktu tercetak', async () => {
    const s = await bootUno('rk-026');
    s.run(100);
    s.inputs.setPressed('btn', true);
    s.run(100);
    s.inputs.setPressed('btn', false);
    s.run(100);
    expect(s.bus.level('D13')).toBe(1);
    s.run(1900);
    s.inputs.setPressed('btn', true);
    s.run(100);
    s.inputs.setPressed('btn', false);
    s.run(100);
    expect(s.bus.level('D13')).toBe(0);
    const detik = Number(/Mulai!\r?\nWaktu: (\d+\.\d\d) detik/.exec(serialOf(s.events))?.[1]);
    expect(detik).toBeGreaterThan(1.95);
    expect(detik).toBeLessThan(2.2);
  }, 120_000);

  test('RK-027 indikator jarak: 100 cm hijau, 30 cm kuning, 10 cm merah', async () => {
    const s = await bootUno('rk-027');
    const lit = () => (['D13', 'D11', 'D9'] as const).filter((p) => s.bus.level(p) === 1);
    s.inputs.setValue('hc', 100);
    s.run(500);
    expect(lit()).toEqual(['D13']);
    s.inputs.setValue('hc', 30);
    s.run(500);
    expect(lit()).toEqual(['D11']);
    s.inputs.setValue('hc', 10);
    s.run(500);
    expect(lit()).toEqual(['D9']);
    expect(serialOf(s.events)).toContain('Jarak: 10 cm');
  }, 120_000);
});

describe('proyek ESP32 tambahan', () => {
  test('RK-066 lampu Telegram: /nyala menyalakan, /status melapor, /mati memadamkan', async () => {
    const s = await bootEsp('rk-066');
    s.run(3000);
    s.inputs.pushTelegram({ text: '/nyala', chat: '42', from: 'Sari' });
    s.run(700);
    expect(s.bus.level('R-D4')).toBe(1);
    s.inputs.pushTelegram({ text: '/status', chat: '42', from: 'Sari' });
    s.run(700);
    s.inputs.pushTelegram({ text: '/mati', chat: '42', from: 'Sari' });
    s.run(700);
    expect(s.bus.level('R-D4')).toBe(0);
    const tg = s.events.flatMap((e) => (e.t === 'telegram' ? [e] : []));
    expect(tg.map((m) => m.text)).toEqual(['Lampu kamar menyala.', 'Lampu sedang menyala.', 'Lampu kamar mati.']);
    expect(tg.every((m) => m.chat === '42')).toBe(true);
  }, 120_000);

  test('RK-067 kuis: tombol B ditekan duluan → LED biru menyala, buzzer berbunyi', async () => {
    const s = await bootEsp('rk-067');
    s.run(100);
    s.inputs.setPressed('btnB', true);
    // Satu putaran loop() berjalan utuh (± 3,3 detik); riwayat pin dibaca per waktu.
    s.run(10);
    s.inputs.setPressed('btnB', false);
    s.run(500);
    expect(s.bus.levelAt('R-D22', 300_000)).toBe(1);
    expect(s.bus.levelAt('R-D23', 300_000)).not.toBe(1);
    expect(s.bus.levelAt('R-D19', 250_000)).toBe(1);
    expect(s.bus.levelAt('R-D19', 600_000)).toBe(0);
    expect(s.bus.level('R-D22')).toBe(0);
    expect(serialOf(s.events)).toContain('Pemain B paling cepat!');
  }, 120_000);

  test('RK-068 dimmer Bluetooth: angka 9 → terang penuh, lalu − dua kali → level 7', async () => {
    const s = await bootEsp('rk-068');
    s.run(100);
    s.inputs.push('bt', '9');
    s.run(100);
    expect(s.bus.pins.get('R-D4')?.pwm?.duty).toBeCloseTo(1, 2);
    s.inputs.push('bt', '--');
    s.run(100);
    expect(s.bus.pins.get('R-D4')?.pwm?.duty).toBeCloseTo((7 * 255) / 9 / 256, 2);
    expect(s.events.flatMap((e) => (e.t === 'bt' ? [e.text] : [])).join('')).toContain('Kecerahan: 77%');
  }, 120_000);
});

describe('proyek Raspberry Pi tambahan (bagian 2)', () => {
  test('RK-069 uji refleks: tombol ditekan 150 ms setelah LED menyala → waktu ± 150 ms', async () => {
    let litAt = -1;
    const s = await runPi('rk-069', 6000, (bus, t) => {
      // Keadaan keluaran pin dibaca langsung (bukan lewat netlist, yang memanggil pressed()).
      const on = bus.pins.get('P12')?.level === 1;
      if (on && litAt < 0) litAt = t;
      if (!on) litAt = -1;
      return litAt >= 0 && t - litAt >= 150_000 ? ['btn'] : [];
    });
    expect(s.errors).toEqual([]);
    const ms = Number(/Waktu reaksi: (\d+) ms/.exec(s.serial)?.[1]);
    expect(ms).toBeGreaterThanOrEqual(150);
    expect(ms).toBeLessThan(170);
  }, 120_000);

  test('RK-070 kuis dua tombol: tombol A → LED merah menyala 3 detik', async () => {
    const s = await runPi('rk-070', 2000, (_bus, t) => (t >= 500_000 && t < 700_000 ? ['btnA'] : []));
    expect(s.errors).toEqual([]);
    expect(s.bus.levelAt('P12', 1_000_000)).toBe(1);
    expect(s.bus.levelAt('P16', 1_000_000)).toBe(0);
    expect(s.serial).toContain('Pemain A paling cepat!');
  }, 120_000);

  test('RK-071 dadu biner: tekan tombol → angka 1–6 tampil di LED sesuai cetakan', async () => {
    const s = await runPi('rk-071', 2000, (_bus, t) => (t >= 300_000 && t < 400_000 ? ['btn'] : []));
    expect(s.errors).toEqual([]);
    const n = Number(/Dadu: (\d)/.exec(s.serial)?.[1]);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(6);
    const t = 1_900_000;
    const shown = (s.bus.levelAt('P22', t) ?? 0) | ((s.bus.levelAt('P16', t) ?? 0) << 1) | ((s.bus.levelAt('P12', t) ?? 0) << 2);
    expect(shown).toBe(n);
  }, 120_000);
});

describe('proyek Uno RK-028 dan RK-029', () => {
  /** Terang pin saat ini: duty PWM bila ada, selain itu 0 atau 1 dari level digital. */
  const terang = (bus: SimBus, pin: string) => bus.pins.get(pin)?.pwm?.duty ?? (bus.pins.get(pin)?.level === 1 ? 1 : 0);

  test('RK-028: lampu menyala 10 detik setelah tombol ditekan, meredup, lalu padam', async () => {
    const s = await bootUno('rk-028');
    s.run(500);
    expect(terang(s.bus, 'D9')).toBe(0);
    s.inputs.setPressed('btn', true);
    s.run(100);
    s.inputs.setPressed('btn', false);
    s.run(4_400); // ± 5 detik
    expect(terang(s.bus, 'D9')).toBe(1);
    s.run(7_100); // ± 12,1 detik: separuh masa redup
    const redup = terang(s.bus, 'D9');
    expect(redup).toBeGreaterThan(0.2);
    expect(redup).toBeLessThan(0.8);
    s.run(1_900); // ± 14 detik
    expect(terang(s.bus, 'D9')).toBe(0);
  }, 60_000);

  test('RK-029: servo menyapu sudut, jarak dicetak, LED menyala bila benda dekat', async () => {
    const s = await bootUno('rk-029');
    s.inputs.setValue('hc', 20);
    s.run(1_400);
    expect(serialOf(s.events)).toMatch(/Sudut 0: (19|20) cm/);
    expect(serialOf(s.events)).toMatch(/Sudut 15: (19|20) cm/);
    expect(s.bus.level('D13')).toBe(1);
    expect(s.bus.models.partStates(s.engine.nowUs()).servo.servoAngle).toBeGreaterThan(20);
    s.inputs.setValue('hc', 100);
    s.run(700);
    expect(s.bus.level('D13')).toBe(0);
  }, 60_000);
});
