// @vitest-environment node
import { describe, expect, test } from 'vitest';
import type { Circuit } from '../../src/circuit/types';
import { partOwners, serialLinks } from '../../src/sim/dual';

const part = (id: string, type: string) => ({ id, type, x: 0, y: 0 }) as Circuit['parts'][number];
const w = (a: string, ap: string, b: string, bp: string) => ({ from: { part: a, pin: ap }, to: { part: b, pin: bp }, color: 'red' as const });

const circuit: Circuit = {
  parts: [part('uno', 'arduino-uno-r3'), part('esp', 'esp32-devkit-v1'), part('r1', 'resistor'), part('r2', 'resistor'), part('lcd', 'lcd-i2c'), part('led', 'led-5mm'), part('rl', 'resistor')],
  wires: [
    // Uno TX → 1k → RX2, RX2 → 2k → GND (pembagi tegangan); TX2 → Uno RX langsung.
    w('uno', 'D1', 'r1', '1'), w('r1', '2', 'esp', 'R-RX2'), w('r2', '1', 'esp', 'R-RX2'), w('r2', '2', 'uno', 'GND-1'),
    w('esp', 'R-TX2', 'uno', 'D0'), w('uno', 'GND-2', 'esp', 'L-GND'),
    w('lcd', 'SDA', 'uno', 'A4'), w('lcd', 'VCC', 'uno', '5V'), w('lcd', 'GND', 'uno', 'GND-3'),
    w('esp', 'R-D2', 'rl', '1'), w('rl', '2', 'led', 'A'), w('led', 'K', 'esp', 'R-GND'),
  ],
};

describe('dua board', () => {
  test('Serial Uno ↔ Serial2 ESP32, juga lewat resistor', () => {
    const links = serialLinks(circuit, [{ id: 'uno', engine: 'uno' }, { id: 'esp', engine: 'esp32' }]);
    expect(links).toEqual(
      expect.arrayContaining([
        { from: 'uno', out: 'serial', to: 'esp', in: 'serial2' },
        { from: 'esp', out: 'uart2', to: 'uno', in: 'serial' },
      ]),
    );
    expect(links).toHaveLength(2);
  });

  test('komponen dimiliki board terdekat', () => {
    const o = partOwners(circuit, ['uno', 'esp']);
    expect(o.lcd).toBe('uno');
    expect(o.led).toBe('esp');
    expect(o.rl).toBe('esp');
  });
});
