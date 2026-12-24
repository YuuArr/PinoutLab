// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { power, uno } from './rig';

describe('sensor lingkungan LM393', () => {
  test('tanah: AO turun saat basah, DO LOW lewat ambang', () => {
    const { bus, inputs } = uno([['s', 'soil-moisture']], [...power('s'), ['s', 'AO', 'uno', 'A0'], ['s', 'DO', 'uno', 'D7']]);
    inputs.setValue('s', 0);
    expect(bus.volts('A0', 0)).toBeCloseTo(5, 5);
    expect(bus.read('D7', 0)).toBe(1);
    inputs.setValue('s', 1);
    expect(bus.volts('A0', 0)).toBeCloseTo(1.5, 5);
    expect(bus.read('D7', 0)).toBe(0);
  });

  test('MQ-2: AO naik saat gas naik', () => {
    const { bus, inputs } = uno([['g', 'mq2']], [...power('g'), ['g', 'AO', 'uno', 'A1'], ['g', 'DO', 'uno', 'D8']]);
    const clean = bus.volts('A1', 0);
    inputs.setValue('g', 0.9);
    expect(bus.volts('A1', 0)).toBeGreaterThan(clean + 3);
    expect(bus.read('D8', 0)).toBe(0);
  });

  test('api dan hujan: DO LOW saat terdeteksi', () => {
    const { bus, inputs } = uno([['f', 'flame'], ['r', 'rain']], [...power('f'), ...power('r'), ['f', 'DO', 'uno', 'D2'], ['r', 'DO', 'uno', 'D3']]);
    expect(bus.read('D2', 0)).toBe(1);
    expect(bus.read('D3', 0)).toBe(1);
    inputs.setValue('f', 0.8);
    inputs.setValue('r', 0.8);
    expect(bus.read('D2', 0)).toBe(0);
    expect(bus.read('D3', 0)).toBe(0);
  });

  test('level air: S naik sampai ± 65% catu, 0 V tanpa catu', () => {
    const { bus, inputs } = uno([['w', 'water-level']], [...power('w'), ['w', 'S', 'uno', 'A2']]);
    inputs.setValue('w', 1);
    expect(bus.volts('A2', 0)).toBeCloseTo(3.25, 5);
    const off = uno([['w', 'water-level']], [['w', 'S', 'uno', 'A2']]);
    off.inputs.setValue('w', 1);
    expect(off.bus.volts('A2', 0)).toBe(0);
  });
});
