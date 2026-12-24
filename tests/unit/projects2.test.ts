// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { compile, sourceHash } from '../../compiler/compile.mjs';
import { listProjects, loadProject } from '../../src/lib/loadProject';
import { validateWiring } from '../../src/sim/validate';
import { SimBus } from '../../src/sim/bus';
import { MemoryInputs } from '../../src/sim/inputs';
import { VirtualClock } from '../../src/sim/clock';
import { createEsp32, runFor } from '../../src/sim/esp32/runtime';
import { createAvr } from '../../src/sim/avr/runtime';
import { COMPILE_BOARD } from '../../src/sim/boards';
import type { SimEvent } from '../../src/sim/protocol';

const NEW = ['rk-010', 'rk-013', 'rk-030', 'rk-031', 'rk-034', 'rk-040', 'rk-050', 'rk-051'];

describe('proyek tahap 1–3', () => {
  test('semua proyek baru dimuat dan rangkaiannya bebas peringatan', async () => {
    const slugs = (await listProjects()).map((p) => p.slug);
    for (const slug of NEW) {
      expect(slugs).toContain(slug);
      const p = await loadProject(slug);
      expect(validateWiring(p.circuit), slug).toEqual([]);
    }
  });

  test('RK-034 memakai token contoh, bukan token asli', async () => {
    const p = await loadProject('rk-034');
    expect(p.sketch).toContain('"TOKEN_BOT_ANDA"');
  });

  test('hasil precompile cocok dengan sumber setiap proyek non-Python', async () => {
    const path = 'public/compiled/manifest.json';
    const manifest = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
    for (const p of await listProjects()) {
      const board = COMPILE_BOARD[p.meta.board];
      if (!board) continue;
      const entry = manifest[p.slug];
      const fresh = entry?.hash === sourceHash(board, p.sketch) && existsSync(`public/compiled/${p.slug}.${entry.format}`);
      expect(fresh, `${p.slug} usang: jalankan npm run precompile`).toBe(true);
    }
  });
});

async function bootEsp32(slug: string) {
  const p = await loadProject(slug);
  const r = await compile('esp32', p.sketch);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const clock = new VirtualClock();
  const inputs = new MemoryInputs();
  const bus = new SimBus(p.circuit, 'esp');
  const events: SimEvent[] = [];
  const engine = await createEsp32(r.data, { clock, inputs, bus, emit: (e) => events.push(e) });
  return { engine, clock, inputs, bus, events, run: (ms: number) => runFor(engine, ms, clock) };
}

async function bootAvr(slug: string, board: 'uno' | 'atmega328p', boardId: string) {
  const p = await loadProject(slug);
  const r = await compile(board, p.sketch);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const inputs = new MemoryInputs();
  const bus = new SimBus(p.circuit, boardId);
  const engine = createAvr(new TextDecoder().decode(r.data), { inputs, bus, emit: () => {} }, board);
  return { engine, inputs, bus };
}

describe('perilaku kode bawaan proyek', () => {
  test('RK-030: tombol ditekan → LED menyala', async () => {
    const s = await bootEsp32('rk-030');
    s.run(100);
    expect(s.bus.models.partStates(s.clock.nowUs()).led.on).toBe(false);
    s.inputs.setPressed('btn', true);
    s.run(100);
    expect(s.bus.models.partStates(s.clock.nowUs()).led.on).toBe(true);
  }, 120_000);

  test('RK-031: perintah Bluetooth F → kedua roda maju (motor kanan dipasang cermin), S → berhenti', async () => {
    const s = await bootEsp32('rk-031');
    s.run(50);
    s.inputs.push('bt', 'F');
    s.run(50);
    let st = s.bus.models.partStates(s.clock.nowUs());
    // Motor kanan terpasang cermin (kabel ditukar), jadi porosnya berputar balik saat roda maju.
    expect([st.motorA.speed, st.motorB.speed]).toEqual([1, -1]);
    s.inputs.push('bt', 'S');
    s.run(50);
    st = s.bus.models.partStates(s.clock.nowUs());
    expect([st.motorA.speed, Math.abs(Number(st.motorB.speed))]).toEqual([0, 0]);
  }, 120_000);

  test('RK-034: benda di 10 cm → pesan Telegram dan buzzer', async () => {
    const s = await bootEsp32('rk-034');
    s.inputs.setValue('hc', 100);
    s.run(3000);
    expect(s.events.some((e) => e.t === 'telegram')).toBe(false);
    s.inputs.setValue('hc', 10);
    s.run(1000);
    const msg = s.events.find((e) => e.t === 'telegram');
    expect(msg && msg.t === 'telegram' && msg.text).toMatch(/10 cm/);
    expect(s.bus.models.partStates(s.clock.nowUs()).bz.on).toBe(true);
  }, 120_000);

  test('RK-010: LED D8 berkedip tiap 1 detik', async () => {
    const s = await bootAvr('rk-010', 'uno', 'uno');
    s.engine.run(2500);
    expect(s.bus.levelAt('D8', 500_000)).toBe(1);
    expect(s.bus.levelAt('D8', 1_500_000)).toBe(0);
  }, 120_000);

  test('RK-013: potensiometer 25% → kecerahan LED ± 25%', async () => {
    const s = await bootAvr('rk-013', 'uno', 'uno');
    s.inputs.setValue('pot', 0.25);
    s.engine.run(100);
    expect(s.bus.models.partStates(s.engine.nowUs()).led.brightness).toBeCloseTo(0.25, 1);
  }, 120_000);

  test('RK-040: LED PB5 berkedip 500 ms', async () => {
    const s = await bootAvr('rk-040', 'atmega328p', 'mcu');
    s.engine.run(1200);
    expect(s.bus.levelAt('P19', 250_000)).toBe(1);
    expect(s.bus.levelAt('P19', 750_000)).toBe(0);
  }, 120_000);
});
