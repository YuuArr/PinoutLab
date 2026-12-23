import { describe, expect, test } from 'vitest';
import { findPin, getPart } from '../../src/parts/registry';

const uno = () => getPart('arduino-uno-r3');

describe('Arduino Uno R3', () => {
  test('punya 32 pin header dan satu soket USB', () => {
    expect(uno().pins.filter((p) => p.kind !== 'usb')).toHaveLength(32);
    expect(uno().pins.filter((p) => p.kind === 'usb')).toHaveLength(1);
  });

  test('celah 160 mil antara pin 8 dan 7', () => {
    expect(findPin(uno(), 'D7').at.x - findPin(uno(), 'D8').at.x).toBeCloseTo(160 * 0.0254, 9);
  });

  test('label mengikuti silkscreen persis', () => {
    expect(findPin(uno(), 'D0').label).toBe('RX←0');
    expect(findPin(uno(), 'D1').label).toBe('TX→1');
    expect(findPin(uno(), 'D11').label).toBe('~11');
  });

  test('pin PWM tepat D3 D5 D6 D9 D10 D11', () => {
    const pwm = uno().pins.filter((p) => p.label.startsWith('~')).map((p) => p.id).sort();
    expect(pwm).toEqual(['D10', 'D11', 'D3', 'D5', 'D6', 'D9']);
  });

  test('pin digital bertegangan logika 5V', () => {
    expect(findPin(uno(), 'D9').voltage).toBe('5V');
  });
});
