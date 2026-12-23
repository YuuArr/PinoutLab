import { describe, expect, test } from 'vitest';
import { findPin, getPart } from '../../src/parts/registry';

const pi = () => getPart('rpi4-b');

describe('Raspberry Pi 4 header 40 pin', () => {
  test('40 pin dengan label ujung yang benar', () => {
    expect(pi().pins.filter((p) => p.kind !== 'usb')).toHaveLength(40);
    expect(findPin(pi(), 'P1').label).toBe('3V3');
    expect(findPin(pi(), 'P2').label).toBe('5V');
    expect(findPin(pi(), 'P40').label).toBe('GPIO21');
  });

  test('GND tepat di 6 9 14 20 25 30 34 39', () => {
    const gnd = pi().pins.filter((p) => p.label === 'GND').map((p) => Number(p.id.slice(1)));
    expect(gnd).toEqual([6, 9, 14, 20, 25, 30, 34, 39]);
    expect(pi().pins.filter((p) => p.kind === 'ground')).toHaveLength(8);
  });

  test('pin 1 dan 2 bersebelahan antar-baris', () => {
    const p1 = findPin(pi(), 'P1').at;
    const p2 = findPin(pi(), 'P2').at;
    expect(p2.x).toBeCloseTo(p1.x, 9);
    expect(Math.abs(p2.y - p1.y)).toBeCloseTo(2.54, 9);
  });

  test('ID_SD dan ID_SC berjenis control', () => {
    expect(findPin(pi(), 'P27').kind).toBe('control');
    expect(findPin(pi(), 'P28').kind).toBe('control');
  });
});
