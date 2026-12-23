// @vitest-environment node
// Proyek Raspberry Pi tambahan dijalankan di Pyodide dengan jam virtual.
import { describe, expect, test } from 'vitest';
import { loadProject } from '../../src/lib/loadProject';
import { SimBus } from '../../src/sim/bus';
import { VirtualClock } from '../../src/sim/clock';
import { MemoryInputs } from '../../src/sim/inputs';
import { createPi } from '../../src/sim/pi/runtime';
import type { SimEvent } from '../../src/sim/protocol';

async function run(slug: string, ms: number, prepare?: (s: { inputs: MemoryInputs; clock: VirtualClock }) => void) {
  const p = await loadProject(slug);
  const clock = new VirtualClock();
  const inputs = new MemoryInputs();
  const bus = new SimBus(p.circuit, 'pi');
  const events: SimEvent[] = [];
  prepare?.({ inputs, clock });
  const pi = await createPi({ clock, inputs, bus, emit: (e) => events.push(e) });
  await pi.run(p.sketch, { untilUs: ms * 1000 });
  const serial = events.flatMap((e) => (e.t === 'serial' ? [e.text] : [])).join('');
  const errors = events.filter((e) => e.t === 'error');
  return { bus, serial, errors, clock };
}

/** Tombol "btn" mulai ditekan pada waktu `ms` (jam virtual). */
const pressAt = (ms: number) => ({ inputs, clock }: { inputs: MemoryInputs; clock: VirtualClock }) => {
  inputs.pressed = () => (clock.nowUs() >= ms * 1000 ? new Set(['btn']) : new Set<string>());
};

describe('proyek Raspberry Pi tambahan', () => {
  test('RK-052 lampu lalu lintas: merah, hijau, lalu kuning', async () => {
    const s = await run('rk-052', 7500);
    expect(s.errors).toEqual([]);
    expect(s.bus.levelAt('P12', 1_000_000)).toBe(1);
    expect(s.bus.levelAt('P22', 4_000_000)).toBe(1);
    expect(s.bus.levelAt('P12', 4_000_000)).toBe(0);
    expect(s.bus.levelAt('P16', 6_500_000)).toBe(1);
    expect(s.serial).toContain('Hijau: jalan');
  }, 120_000);

  test('RK-053 LED bernapas: duty PWM GPIO18 naik bertahap', async () => {
    const s = await run('rk-053', 500);
    expect(s.errors).toEqual([]);
    const duty = s.bus.pins.get('P12')?.pwm?.duty ?? 0;
    expect(duty).toBeGreaterThan(0.4);
    expect(duty).toBeLessThan(0.6);
  }, 120_000);

  test('RK-054 bel pintu: tekan tombol, buzzer berbunyi dua kali', async () => {
    const s = await run('rk-054', 1500, pressAt(300));
    expect(s.errors).toEqual([]);
    expect(s.serial).toContain('Tamu ke-1');
    const rises = s.bus.history.filter((h) => h.pin === 'P12' && h.level === 1).length;
    expect(rises).toBe(2);
  }, 120_000);

  test('RK-055 lampu berjalan: GPIO18 lalu GPIO23', async () => {
    const s = await run('rk-055', 400);
    expect(s.errors).toEqual([]);
    expect(s.bus.levelAt('P12', 50_000)).toBe(1);
    expect(s.bus.levelAt('P16', 150_000)).toBe(1);
    expect(s.bus.levelAt('P12', 150_000)).toBe(0);
  }, 120_000);

  test('RK-056 Morse: SOS dikirim dan LED berkedip', async () => {
    const s = await run('rk-056', 6000);
    expect(s.errors).toEqual([]);
    expect(s.serial).toContain('S ...\nO ---\nS ...\n');
    expect(s.bus.levelAt('P12', 100_000)).toBe(1);
    expect(s.bus.levelAt('P22', 100_000)).toBe(1);
  }, 120_000);

  test('RK-057 penghitung biner: satu tekanan → 001', async () => {
    const s = await run('rk-057', 800, pressAt(300));
    expect(s.errors).toEqual([]);
    expect(s.serial).toContain('Hitungan 1 = biner 001');
    expect(s.bus.pins.get('P22')?.level).toBe(1);
    expect(s.bus.pins.get('P12')?.level).toBe(0);
  }, 120_000);

  test('RK-058 sensor parkir: jarak 20 cm terbaca dan buzzer bip', async () => {
    const s = await run('rk-058', 1000, ({ inputs }) => inputs.setValue('hc', 20));
    expect(s.errors).toEqual([]);
    const cm = Number(s.serial.match(/Jarak: (\d+) cm/)?.[1]);
    expect(Math.abs(cm - 20)).toBeLessThanOrEqual(1);
    expect(s.bus.history.some((h) => h.pin === 'P26' && h.level === 1)).toBe(true);
  }, 120_000);

  test('RK-059 servo: 0° lalu 45°', async () => {
    const p = await loadProject('rk-059');
    const s = await run('rk-059', 1500);
    expect(s.errors).toEqual([]);
    expect(s.serial).toContain('Sudut 45 derajat');
    const state = s.bus.models.partStates(s.clock.nowUs()) as Record<string, { servoAngle?: number }>;
    expect(state.servo.servoAngle).toBeCloseTo(45, -1);
    expect(p.meta.board).toBe('rpi4-b');
  }, 120_000);
});
