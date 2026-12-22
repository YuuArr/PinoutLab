import { describe, expect, test } from 'vitest';
import { findPin, getPart } from '../../src/parts/registry';

const chip = () => getPart('atmega328p-dip28');

describe('ATmega328P DIP-28', () => {
  test('28 pin dengan label ujung yang benar', () => {
    expect(chip().pins).toHaveLength(28);
    expect(findPin(chip(), 'P1').label).toBe('PC6 RESET');
    expect(findPin(chip(), 'P28').label).toBe('PC5 SCL');
  });

  test('pin 1 dan 28 sejajar, terpisah 7.62 mm', () => {
    const p1 = findPin(chip(), 'P1').at;
    const p28 = findPin(chip(), 'P28').at;
    expect(p28.y).toBeCloseTo(p1.y, 9);
    expect(p28.x - p1.x).toBeCloseTo(7.62, 9);
  });

  test('pin 14 dan 15 di dasar chip, sejajar', () => {
    expect(findPin(chip(), 'P14').at.y).toBeCloseTo(findPin(chip(), 'P15').at.y, 9);
    expect(findPin(chip(), 'P14').at.y).toBeGreaterThan(findPin(chip(), 'P1').at.y);
  });
});
