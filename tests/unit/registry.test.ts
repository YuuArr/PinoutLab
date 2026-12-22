import { describe, expect, test } from 'vitest';
import { findPin, getPart, UnknownPinError } from '../../src/parts/registry';

describe('registry part', () => {
  test('findPin menemukan pin berdasarkan id', () => {
    expect(findPin(getPart('esp32-devkit-v1'), 'R-D2').label).toBe('D2');
  });

  test('pin yang tidak ada melempar UnknownPinError dengan id part dan pin', () => {
    const part = getPart('esp32-devkit-v1');
    expect(() => findPin(part, 'R-D99')).toThrow(UnknownPinError);
    expect(() => findPin(part, 'R-D99')).toThrow(/esp32-devkit-v1.*R-D99/);
  });
});
