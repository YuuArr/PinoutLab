import { describe, expect, test } from 'vitest';
import { PinTracer } from '../../src/sim/pinTrace';

const label = (pin: string) => ({ name: pin, to: pin === 'D7' ? 'LED led1' : undefined });

describe('log aktivitas pin', () => {
  test('perubahan level, mode, PWM, dan nada ditulis satu baris dengan waktu dan komponen tujuan', () => {
    const tr = new PinTracer(label);
    tr.observe({ t: 1_000, pin: 'D7', kind: 'mode', mode: 'output' });
    tr.observe({ t: 1_234_000, pin: 'D7', kind: 'level', level: 1 });
    tr.observe({ t: 1_300_000, pin: 'D9', kind: 'pwm', freq: 490, duty: 0.5 });
    tr.observe({ t: 1_400_000, pin: 'D2', kind: 'tone', freq: 2000 });
    tr.observe({ t: 1_500_000, pin: 'D2', kind: 'tone', freq: 0 });
    expect(tr.flush(1_600_000)).toEqual([
      '[0.001 s] D7 dijadikan OUTPUT · ke LED led1',
      '[1.234 s] D7 → HIGH · ke LED led1',
      '[1.300 s] D9 PWM 490 Hz, duty 50%',
      '[1.400 s] D2 nada 2000 Hz',
      '[1.500 s] D2 nada berhenti',
    ]);
    expect(tr.flush(1_700_000)).toEqual([]);
  });

  test('pin yang berganti sangat cepat diringkas menjadi frekuensi, lalu dilaporkan saat berhenti', () => {
    const tr = new PinTracer(label);
    // 1 kHz: berganti tiap 500 µs selama 33 ms.
    for (let i = 0; i < 66; i++) tr.observe({ t: 10_000 + i * 500, pin: 'D2', kind: 'level', level: (i % 2 ? 0 : 1) as 0 | 1 });
    expect(tr.flush(43_000)).toEqual(['[0.010 s] D2 berganti cepat ± 1.0 kHz (nada, PWM, atau komunikasi data)']);
    // Frame berikutnya dengan laju sama tidak menulis ulang.
    for (let i = 66; i < 132; i++) tr.observe({ t: 10_000 + i * 500, pin: 'D2', kind: 'level', level: (i % 2 ? 0 : 1) as 0 | 1 });
    expect(tr.flush(76_000)).toEqual([]);
    // Diam lebih dari 200 ms: dilaporkan berhenti beserta level akhirnya.
    expect(tr.flush(200_000)).toEqual([]);
    expect(tr.flush(400_000)).toEqual(['[0.075 s] D2 berhenti di LOW']);
  });

  test('nilai PWM atau nada yang sama tidak ditulis ulang', () => {
    const tr = new PinTracer(label);
    tr.observe({ t: 0, pin: 'D9', kind: 'pwm', freq: 50, duty: 0.075 });
    tr.observe({ t: 20_000, pin: 'D9', kind: 'pwm', freq: 50, duty: 0.075 });
    expect(tr.flush(30_000)).toHaveLength(1);
  });

  test('baris per frame dibatasi supaya Serial Monitor tidak banjir', () => {
    const tr = new PinTracer(label);
    for (let i = 0; i < 80; i++) tr.observe({ t: i, pin: `P${i}`, kind: 'mode', mode: 'output' });
    const lines = tr.flush(100);
    expect(lines).toHaveLength(31);
    expect(lines.at(-1)).toBe('… 50 baris log pin dilewati');
  });
});

describe('log aktivitas pin dari simulasi sungguhan', () => {
  test('Uno rk-010: pinMode dan digitalWrite muncul berurutan dengan nama komponen tujuan', async () => {
    const { bootUno } = await import('./simHarness');
    const sim = await bootUno('rk-010');
    sim.run(1500);
    const lines = sim.events.flatMap((e) => (e.t === 'trace' ? e.lines : []));
    expect(lines).toContain('[0.000 s] D8 dijadikan OUTPUT · ke LED 5 mm (led)');
    expect(lines.some((l) => /^\[0\.000 s\] D8 → HIGH · ke LED 5 mm \(led\)$/.test(l))).toBe(true);
    expect(lines.some((l) => /^\[1\.000 s\] D8 → LOW · ke LED 5 mm \(led\)$/.test(l))).toBe(true);
    expect(lines.some((l) => l.includes('D13 → HIGH'))).toBe(true);
  });

  test('log pin disisipkan tepat di antara keluaran Serial sesuai urutan kode', async () => {
    const { bootUnoSource } = await import('./simHarness');
    const { loadProject } = await import('../../src/lib/loadProject');
    const p = await loadProject('rk-010');
    const sketch = `void setup() {
  Serial.begin(9600);
  pinMode(8, OUTPUT);
  Serial.println("sebelum");
  digitalWrite(8, HIGH);
  Serial.println("sesudah");
}
void loop() {}`;
    const sim = await bootUnoSource(sketch, p.circuit);
    sim.run(100);
    const log = sim.events.flatMap((e) => (e.t === 'serial' ? [e.text] : e.t === 'trace' ? e.lines.map((l) => `<${l}>`) : [])).join('');
    expect(log.indexOf('sebelum')).toBeLessThan(log.indexOf('D8 → HIGH'));
    expect(log.indexOf('D8 → HIGH')).toBeLessThan(log.indexOf('sesudah'));
  });

  test('label pin menembus resistor ke komponen sesudahnya', async () => {
    const { loadProject } = await import('../../src/lib/loadProject');
    const { SimBus } = await import('../../src/sim/bus');
    const { pinLabeler } = await import('../../src/sim/pinTrace');
    const p = await loadProject('rk-010');
    const label = pinLabeler(new SimBus(p.circuit, 'uno'));
    expect(label('D8')).toEqual({ name: 'D8', to: 'LED 5 mm (led)' });
    expect(label('D2')).toEqual({ name: 'D2' });
  });
});

describe('log gabungan di Serial Monitor', () => {
  test('baris log pin ditandai dan diselipkan sebelum baris Serial yang belum selesai', async () => {
    const { appendTrace, TRACE_MARK } = await import('../../src/simulator/useEngine');
    // Serial yang sedang terkirim ("U" lalu "ID: …") tidak boleh terpotong log pin.
    expect(appendTrace('Siap\nU', ['[0.100 s] D8 → HIGH']) + 'ID: 7A').toBe(`Siap\n${TRACE_MARK}[0.100 s] D8 → HIGH\nUID: 7A`);
    expect(appendTrace('ok\n', ['a', 'b'])).toBe(`ok\n${TRACE_MARK}a\n${TRACE_MARK}b\n`);
  });
});
