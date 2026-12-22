import { describe, expect, test } from 'vitest';
import { findPin, getPart } from '../../src/parts/registry';

describe('part pendukung', () => {
  test('ECHO HC-SR04 mengeluarkan 5V dan diberi peringatan', () => {
    const echo = findPin(getPart('hc-sr04'), 'ECHO');
    expect(echo.voltage).toBe('5V');
    expect(echo.warn).toMatch(/5V/);
    expect(echo.label).toBe('Echo');
  });

  test('pin HC-SR04 berjarak 2.54 mm berurutan VCC TRIG ECHO GND', () => {
    const pins = getPart('hc-sr04').pins;
    expect(pins.map((p) => p.id)).toEqual(['VCC', 'TRIG', 'ECHO', 'GND']);
    for (let i = 1; i < pins.length; i++) expect(pins[i].at.x - pins[i - 1].at.x).toBeCloseTo(2.54, 9);
  });

  test('konektor SG90 urut GND 5V SIG', () => {
    expect(getPart('sg90').pins.map((p) => p.id)).toEqual(['GND', '5V', 'SIG']);
  });

  test('power rail punya 12 lubang + dan 12 lubang −', () => {
    const pins = getPart('power-rail').pins;
    expect(pins.filter((p) => p.kind === 'power')).toHaveLength(12);
    expect(pins.filter((p) => p.kind === 'ground')).toHaveLength(12);
    expect(findPin(getPart('power-rail'), 'P+0').label).toBe('+');
    expect(findPin(getPart('power-rail'), 'N-11').label).toBe('−');
  });

  test('setiap part terdaftar mencatat sumber data', () => {
    for (const id of ['hc-sr04', 'sg90', 'power-rail'] as const) expect(getPart(id).source.length).toBeGreaterThan(0);
  });
});
