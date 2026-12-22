// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { loadProject } from '../../src/lib/loadProject';
import { SimBus } from '../../src/sim/bus';
import { VirtualClock } from '../../src/sim/clock';
import { MemoryInputs } from '../../src/sim/inputs';
import { createPi } from '../../src/sim/pi/runtime';
import type { SimEvent } from '../../src/sim/protocol';
import type { Circuit } from '../../src/circuit/types';

async function boot(circuit: Circuit) {
  const clock = new VirtualClock();
  const inputs = new MemoryInputs();
  const bus = new SimBus(circuit, 'pi');
  const events: SimEvent[] = [];
  const pi = await createPi({ clock, inputs, bus, emit: (e) => events.push(e) });
  return { pi, clock, inputs, bus, events };
}

const bare: Circuit = { parts: [{ id: 'pi', type: 'rpi4-b', x: 0, y: 0 }], wires: [] };

describe('mesin Raspberry Pi (Pyodide)', () => {
  test('RK-050: GPIO17 bernilai 1 lalu 0 setelah 1 detik', async () => {
    const p = await loadProject('rk-050');
    const s = await boot(p.circuit);
    await s.pi.run(p.sketch, { untilUs: 2_500_000 });
    expect(s.bus.levelAt('P11', 500_000)).toBe(1);
    expect(s.bus.levelAt('P11', 1_500_000)).toBe(0);
    expect(s.bus.levelAt('P11', 2_200_000)).toBe(1);
    expect(s.events.some((e) => e.t === 'stopped')).toBe(true);
  }, 120_000);

  test('RK-051: tombol ditekan membuat LED menyala', async () => {
    const p = await loadProject('rk-051');
    const s = await boot(p.circuit);
    await s.pi.run(p.sketch, { untilUs: 200_000 });
    expect(s.bus.models.partStates(s.clock.nowUs()).led.on).toBe(false);
    s.inputs.setPressed('btn', true);
    await s.pi.run(p.sketch, { untilUs: 400_000 });
    // Saat program jalan LED menyala; GPIO.cleanup() di finally memadamkannya lagi saat dihentikan.
    expect(s.bus.levelAt('P11', 350_000)).toBe(1);
    expect(s.bus.pins.get('P11')?.mode).toBe('input');
  }, 120_000);

  test('print masuk ke Serial Monitor (terminal)', async () => {
    const s = await boot(bare);
    await s.pi.run('print("Halo Pi")\nprint(1 + 2)\n', { untilUs: 1000 });
    expect(s.events.filter((e) => e.t === 'serial').map((e) => (e.t === 'serial' ? e.text : '')).join('')).toBe('Halo Pi\n3\n');
  }, 120_000);

  test('modul tak dikenal menghasilkan error berbahasa Indonesia', async () => {
    const s = await boot(bare);
    await s.pi.run('import numpy\n', { untilUs: 1000 });
    const err = s.events.find((e) => e.t === 'error');
    expect(err && err.t === 'error' && err.message).toMatch(/Modul 'numpy' belum didukung/);
  }, 120_000);

  test('error sintaks menyebut baris', async () => {
    const s = await boot(bare);
    await s.pi.run('x = 1\nif x\n  print(x)\n', { untilUs: 1000 });
    const err = s.events.find((e) => e.t === 'error');
    expect(err && err.t === 'error' && err.message).toMatch(/baris 2/);
  }, 120_000);

  test('gpiozero blink() di latar belakang dan PWMLED', async () => {
    const s = await boot(bare);
    const src = 'from gpiozero import LED, PWMLED\nfrom signal import pause\nLED(17).blink(on_time=0.5, off_time=0.5)\nPWMLED(18).value = 0.3\npause()\n';
    await s.pi.run(src, { untilUs: 1_200_000 });
    expect(s.bus.levelAt('P11', 250_000)).toBe(1);
    expect(s.bus.levelAt('P11', 750_000)).toBe(0);
    expect(s.bus.levelAt('P11', 1_100_000)).toBe(1);
    expect(s.bus.pins.get('P12')?.pwm?.duty).toBeCloseTo(0.3);
  }, 120_000);
});
