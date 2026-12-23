// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { createAvr } from '../../src/sim/avr/runtime';
import { MemoryInputs } from '../../src/sim/inputs';
import { SimBus } from '../../src/sim/bus';
import { listProjects, loadProject } from '../../src/lib/loadProject';
import { validateWiring } from '../../src/sim/validate';
import { checkSource } from '../../src/sim/interp';
import type { Circuit } from '../../src/circuit/types';

const SLUGS = ['rk-041', 'rk-042', 'rk-043', 'rk-044', 'rk-045', 'rk-046', 'rk-047', 'rk-048', 'rk-049', 'rk-060', 'rk-061', 'rk-062', 'rk-063', 'rk-064', 'rk-065', 'rk-076', 'rk-077', 'rk-094', 'rk-095', 'rk-096', 'rk-097', 'rk-098', 'rk-099', 'rk-100'];

/** Menjalankan hex hasil precompile proyek di rangkaian aslinya. */
function boot(slug: string) {
  const hex = readFileSync(`public/compiled/${slug}.hex`, 'utf8');
  const circuit = JSON.parse(readFileSync(`src/content/projects/${slug}/circuit.json`, 'utf8')) as Circuit;
  const inputs = new MemoryInputs();
  const bus = new SimBus(circuit, 'mcu');
  const errors: string[] = [];
  const engine = createAvr(hex, { inputs, bus, emit: (e) => { if (e.t === 'error') errors.push(e.message); } }, 'atmega328p');
  return { engine, inputs, bus, errors };
}

/** Level pin chip (P15 = PB1 … P19 = PB5) pada waktu tertentu (ms). */
const lv = (s: ReturnType<typeof boot>, pin: string, ms: number) => s.bus.levelAt(pin, ms * 1000);

describe('proyek ATmega328P', () => {
  test.each(SLUGS)('%s dimuat, rangkaiannya aman, dan kodenya bisa dijalankan penerjemah', async (slug) => {
    expect((await listProjects()).map((p) => p.slug)).toContain(slug);
    const p = await loadProject(slug);
    expect(p.meta.board).toBe('atmega328p-dip28');
    // Servo RK-047 dicatu modul catu daya, bukan dari chip, jadi tidak ada catatan sama sekali.
    expect(validateWiring(p.circuit).map((w) => w.rule)).toEqual([]);
    expect(checkSource('atmega328p', p.sketch)).toEqual([]);
    expect(p.notes.length).toBeGreaterThanOrEqual(4);
  });

  test('RK-041: merah 3 s, hijau 3 s, kuning 1 s', () => {
    const s = boot('rk-041');
    s.engine.run(7500);
    expect(s.errors).toEqual([]);
    const at = (ms: number) => [lv(s, 'P17', ms), lv(s, 'P15', ms), lv(s, 'P16', ms)];
    expect(at(1500)).toEqual([1, 0, 0]);
    expect(at(4500)).toEqual([0, 1, 0]);
    expect(at(6500)).toEqual([0, 0, 1]);
    expect(at(7200)).toEqual([1, 0, 0]);
  }, 120_000);

  test('RK-042: lampu berjalan maju lalu memantul', () => {
    const s = boot('rk-042');
    s.engine.run(900);
    const lit = (ms: number) => ['P15', 'P16', 'P17', 'P18', 'P19'].filter((p) => lv(s, p, ms) === 1);
    expect([50, 150, 250, 350, 450, 550, 650, 750, 850].map((ms) => lit(ms))).toEqual([
      ['P15'], ['P16'], ['P17'], ['P18'], ['P19'], ['P18'], ['P17'], ['P16'], ['P15'],
    ]);
  }, 120_000);

  test('RK-043: LED menyala hanya selama tombol ditekan', () => {
    const s = boot('rk-043');
    s.engine.run(100);
    expect(lv(s, 'P15', 90)).toBe(0);
    s.inputs.setPressed('btn', true);
    s.engine.run(100);
    expect(lv(s, 'P15', 190)).toBe(1);
    s.inputs.setPressed('btn', false);
    s.engine.run(100);
    expect(lv(s, 'P15', 290)).toBe(0);
  }, 120_000);

  test('RK-044: tiga tekanan tombol → biner 011', () => {
    const s = boot('rk-044');
    s.engine.run(100);
    for (let i = 0; i < 3; i++) {
      s.inputs.setPressed('btn', true);
      s.engine.run(100);
      s.inputs.setPressed('btn', false);
      s.engine.run(100);
    }
    const t = s.engine.nowUs() / 1000 - 10;
    expect([lv(s, 'P15', t), lv(s, 'P16', t), lv(s, 'P17', t)]).toEqual([1, 1, 0]);
  }, 120_000);

  test('RK-045: huruf S = tiga titik 200 ms, O dimulai dengan strip 600 ms', () => {
    const s = boot('rk-045');
    s.engine.run(2200);
    expect([100, 300, 500, 700, 900].map((ms) => lv(s, 'P19', ms))).toEqual([1, 0, 1, 0, 1]);
    // S selesai di 1200 ms (3 × 400 ms) + jeda huruf 400 ms → strip pertama 1600–2200 ms.
    expect(lv(s, 'P19', 1400)).toBe(0);
    expect(lv(s, 'P19', 1700)).toBe(1);
    expect(lv(s, 'P19', 2100)).toBe(1);
    expect(lv(s, 'P15', 2100)).toBe(1);
  }, 120_000);

  test('RK-046: buzzer diam saat jauh, berbunyi terus saat sangat dekat', () => {
    const s = boot('rk-046');
    s.inputs.setValue('hc', 100);
    s.engine.run(600);
    const t1 = s.engine.nowUs() / 1000;
    expect([t1 - 300, t1 - 150, t1 - 10].map((ms) => lv(s, 'P15', ms))).toEqual([0, 0, 0]);
    s.inputs.setValue('hc', 5);
    s.engine.run(600);
    const t2 = s.engine.nowUs() / 1000;
    expect([t2 - 300, t2 - 150, t2 - 10].map((ms) => lv(s, 'P15', ms))).toEqual([1, 1, 1]);
  }, 120_000);

  test('RK-047: servo berputar 0° → 90° → 180°', () => {
    const s = boot('rk-047');
    const angle = () => s.bus.models.partStates(s.engine.nowUs()).servo.servoAngle;
    s.engine.run(800);
    expect(angle()).toBeCloseTo(0, -1);
    s.engine.run(1000);
    expect(angle()).toBeCloseTo(90, -1);
    s.engine.run(1000);
    expect(angle()).toBeCloseTo(180, -1);
  }, 180_000);

  test('RK-048: LED nyaris padam di awal, terang di puncak, setengah di tengah', () => {
    const s = boot('rk-048');
    s.engine.run(1100);
    // Bagian waktu menyala dalam satu periode 2 ms, dicuplik tiap 20 µs.
    const duty = (ms: number) => {
      let on = 0;
      for (let i = 0; i < 100; i++) on += lv(s, 'P15', ms + i * 0.02) === 1 ? 1 : 0;
      return on / 100;
    };
    expect(duty(20)).toBeLessThan(0.1);
    expect(Math.abs(duty(500) - 0.5)).toBeLessThan(0.15);
    expect(duty(980)).toBeGreaterThan(0.85);
  }, 120_000);

  test('RK-049: tombol menyalakan mode darurat, tekan lagi mematikannya', () => {
    const s = boot('rk-049');
    const press = () => {
      s.inputs.setPressed('btn', true);
      s.engine.run(50);
      s.inputs.setPressed('btn', false);
    };
    s.engine.run(100);
    expect(['P15', 'P16', 'P17'].map((p) => lv(s, p, 90))).toEqual([0, 0, 0]);
    press();
    const t0 = s.engine.nowUs() / 1000 - 50;
    s.engine.run(600);
    expect([lv(s, 'P15', t0 + 50), lv(s, 'P16', t0 + 50), lv(s, 'P17', t0 + 50)]).toEqual([1, 0, 1]);
    expect([lv(s, 'P15', t0 + 200), lv(s, 'P16', t0 + 200), lv(s, 'P17', t0 + 200)]).toEqual([1, 0, 0]);
    expect([lv(s, 'P15', t0 + 300), lv(s, 'P16', t0 + 300), lv(s, 'P17', t0 + 300)]).toEqual([0, 1, 1]);
    press();
    s.engine.run(200);
    const t1 = s.engine.nowUs() / 1000 - 10;
    expect(['P15', 'P16', 'P17'].map((p) => lv(s, p, t1))).toEqual([0, 0, 0]);
  }, 120_000);

  /** Menekan tombol selama `ms`, lalu melepasnya. */
  const tekan = (s: ReturnType<typeof boot>, id: string, ms = 50) => {
    s.inputs.setPressed(id, true);
    s.engine.run(ms);
    s.inputs.setPressed(id, false);
  };
  /** Menjalankan per 5 ms sampai pin bernilai 1; memberi waktunya (ms). */
  const tunggu = (s: ReturnType<typeof boot>, pin: string, maks: number) => {
    for (let t = 0; t < maks; t += 5) {
      s.engine.run(5);
      const now = s.engine.nowUs() / 1000;
      if (lv(s, pin, now - 1) === 1) return now;
    }
    throw new Error(`${pin} tidak pernah menyala`);
  };
  const ms = (s: ReturnType<typeof boot>) => s.engine.nowUs() / 1000;

  test('RK-060: reaksi cepat → hijau, reaksi lambat → merah', () => {
    const s = boot('rk-060');
    tunggu(s, 'P17', 4000);
    s.engine.run(100);
    tekan(s, 'btn');
    s.engine.run(50);
    expect([lv(s, 'P15', ms(s) - 1), lv(s, 'P16', ms(s) - 1), lv(s, 'P17', ms(s) - 1)]).toEqual([1, 0, 0]);
    s.engine.run(1600);
    tunggu(s, 'P17', 4000);
    s.engine.run(500);
    tekan(s, 'btn');
    s.engine.run(50);
    expect([lv(s, 'P15', ms(s) - 1), lv(s, 'P16', ms(s) - 1)]).toEqual([0, 1]);
  }, 120_000);

  test('RK-060: menekan sebelum lampu kuning dihitung curang', () => {
    const s = boot('rk-060');
    s.engine.run(300);
    tekan(s, 'btn');
    s.engine.run(50);
    expect([lv(s, 'P16', ms(s) - 1), lv(s, 'P18', ms(s) - 1), lv(s, 'P17', ms(s) - 1)]).toEqual([1, 1, 0]);
  }, 120_000);

  test('RK-061: kode A-B-B-A membuka (hijau), kode salah → merah dan buzzer', () => {
    const s = boot('rk-061');
    s.engine.run(50);
    for (const b of ['btnA', 'btnB', 'btnB', 'btnA']) {
      tekan(s, b);
      s.engine.run(100);
    }
    expect([lv(s, 'P15', ms(s) - 1), lv(s, 'P16', ms(s) - 1)]).toEqual([1, 0]);
    s.engine.run(2100);
    for (const b of ['btnA', 'btnA', 'btnB', 'btnA']) {
      tekan(s, b);
      s.engine.run(100);
    }
    expect([lv(s, 'P15', ms(s) - 1), lv(s, 'P16', ms(s) - 1), lv(s, 'P17', ms(s) - 1)]).toEqual([0, 1, 1]);
  }, 120_000);

  test('RK-062: 60 BPM merah lalu hijau tiap detik; tombol → 90 BPM', () => {
    const s = boot('rk-062');
    s.engine.run(4200);
    expect([lv(s, 'P15', 20), lv(s, 'P16', 20), lv(s, 'P17', 20)]).toEqual([1, 0, 1]);
    expect(lv(s, 'P15', 500)).toBe(0);
    expect([lv(s, 'P15', 1020), lv(s, 'P16', 1020)]).toEqual([0, 1]);
    expect(lv(s, 'P16', 3020)).toBe(1);
    expect(lv(s, 'P15', 4020)).toBe(1);
    tekan(s, 'btn', 20);
    const t0 = tunggu(s, 'P15', 200);
    s.engine.run(800);
    expect(lv(s, 'P16', t0 + 670 + 20)).toBe(1);
    expect(lv(s, 'P16', t0 + 400)).toBe(0);
  }, 120_000);

  test('RK-063: dadu menampilkan angka 1–6 dan lama tekan mengubah hasil', () => {
    const s = boot('rk-063');
    const angka = () => [15, 16, 17].reduce((n, p, i) => n + (lv(s, `P${p}`, ms(s) - 1) === 1 ? 1 << i : 0), 0);
    s.engine.run(50);
    expect(angka()).toBe(0);
    tekan(s, 'btn', 45);
    s.engine.run(100);
    const a = angka();
    tekan(s, 'btn', 25);
    s.engine.run(100);
    const b = angka();
    for (const v of [a, b]) {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
    }
    expect(b).not.toBe(a);
  }, 120_000);

  test('RK-064: hijau saat kosong, merah berkedip saat ada benda 20 cm', () => {
    const s = boot('rk-064');
    s.inputs.setValue('hc', 150);
    s.engine.run(500);
    expect([lv(s, 'P15', ms(s) - 1), lv(s, 'P16', ms(s) - 1)]).toEqual([1, 0]);
    s.inputs.setValue('hc', 20);
    s.engine.run(1200);
    const t = ms(s);
    const merah = Array.from({ length: 20 }, (_, i) => lv(s, 'P16', t - 1000 + i * 50));
    expect(merah).toContain(1);
    expect(merah).toContain(0);
    expect(lv(s, 'P15', t - 500)).toBe(0);
  }, 120_000);

  test('RK-065: tombol membuka pintu ke 90°, tekan lagi menutup ke 0°', () => {
    const s = boot('rk-065');
    const sudut = () => s.bus.models.partStates(s.engine.nowUs()).servo.servoAngle;
    s.engine.run(500);
    expect(sudut()).toBeCloseTo(0, -1);
    tekan(s, 'btn', 100);
    s.engine.run(800);
    expect(sudut()).toBeCloseTo(90, -1);
    tekan(s, 'btn', 100);
    s.engine.run(800);
    expect(sudut()).toBeCloseTo(0, -1);
  }, 180_000);
});
