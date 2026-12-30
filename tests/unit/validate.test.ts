import { describe, expect, test } from 'vitest';
import { validateWiring as validateRaw } from '../../src/sim/validate';
import type { Circuit, PinRef, PlacedPart } from '../../src/circuit/types';
import { withUsb } from './power';

const r = (part: string, pin: string): PinRef => ({ part, pin });
const w = (a: PinRef, b: PinRef) => ({ from: a, to: b, color: 'red' as const });
const P = (id: string, type: PlacedPart['type'], value?: string): PlacedPart => ({ id, type, x: 0, y: 0, ...(value ? { props: { value } } : {}) });
// Semua rangkaian uji diberi adaptor USB; aturan no-power diuji terpisah.
const validateWiring = (c: Circuit) => validateRaw(withUsb(c));
const rules = (c: Circuit) => validateWiring(c).map((x) => x.rule);

const ledOn = (gpio: string, withResistor = true): Circuit => ({
  parts: [P('esp', 'esp32-devkit-v1'), P('led', 'led-5mm'), ...(withResistor ? [P('r', 'resistor', '220 Ω')] : [])],
  wires: withResistor
    ? [w(r('esp', gpio), r('r', '1')), w(r('r', '2'), r('led', 'A')), w(r('led', 'K'), r('esp', 'L-GND'))]
    : [w(r('esp', gpio), r('led', 'A')), w(r('led', 'K'), r('esp', 'L-GND'))],
});

describe('validateWiring', () => {
  test('LED dengan resistor di D4: tanpa peringatan', () => {
    expect(rules(ledOn('R-D4'))).toEqual([]);
  });

  test('led-no-resistor: LED langsung ke GPIO', () => {
    const warns = validateWiring(ledOn('R-D4', false));
    expect(warns.map((x) => x.rule)).toEqual(['led-no-resistor']);
    expect(warns[0].message).toMatch(/resistor/);
  });

  test('input-only-output: LED di D34 diberi peringatan, di D4 tidak', () => {
    expect(rules(ledOn('L-D34'))).toContain('input-only-output');
    expect(validateWiring(ledOn('L-D34')).find((x) => x.rule === 'input-only-output')?.message).toMatch(/D34.*input/i);
  });

  test('strapping-load: LED di D12 diberi peringatan, D4 tidak', () => {
    expect(rules(ledOn('L-D12'))).toContain('strapping-load');
    expect(rules(ledOn('R-D4'))).not.toContain('strapping-load');
  });

  const hc = (divider: boolean): Circuit => ({
    parts: [P('esp', 'esp32-devkit-v1'), P('hc', 'hc-sr04'), ...(divider ? [P('r1', 'resistor', '1 kΩ'), P('r2', 'resistor', '2 kΩ')] : [])],
    wires: [
      w(r('esp', 'L-VIN'), r('hc', 'VCC')),
      w(r('esp', 'L-GND'), r('hc', 'GND')),
      w(r('esp', 'R-D5'), r('hc', 'TRIG')),
      ...(divider
        ? [w(r('hc', 'ECHO'), r('r1', '1')), w(r('r1', '2'), r('esp', 'R-D18')), w(r('esp', 'R-D18'), r('r2', '1')), w(r('r2', '2'), r('esp', 'R-GND'))]
        : [w(r('hc', 'ECHO'), r('esp', 'R-D18'))]),
    ],
  });

  test('5v-into-3v3: ECHO langsung ke D18 ESP32', () => {
    const warn = validateWiring(hc(false)).find((x) => x.rule === '5v-into-3v3');
    expect(warn?.message).toMatch(/ECHO.*5V.*D18.*3\.3V/);
  });

  test('5v-into-3v3: lewat pembagi tegangan 1k/2k tidak diberi peringatan', () => {
    expect(rules(hc(true))).not.toContain('5v-into-3v3');
  });

  test('5v-into-3v3 tidak berlaku untuk Arduino Uno (5V)', () => {
    const c: Circuit = { parts: [P('uno', 'arduino-uno-r3'), P('hc', 'hc-sr04')], wires: [w(r('hc', 'ECHO'), r('uno', 'D10'))] };
    expect(rules(c)).not.toContain('5v-into-3v3');
  });

  const car = (commonGround: boolean, motorFromBoard = false): Circuit => ({
    parts: [P('esp', 'esp32-devkit-v1'), P('drv', 'l298n'), P('bat', 'battery-2x18650'), P('m', 'tt-motor')],
    wires: [
      w(r('esp', 'L-D25'), r('drv', 'IN1')),
      w(r('esp', 'L-D26'), r('drv', 'IN2')),
      w(motorFromBoard ? r('esp', 'L-VIN') : r('bat', 'P'), r('drv', '12V')),
      w(r('bat', 'N'), r('drv', 'GND')),
      ...(commonGround ? [w(r('drv', 'GND'), r('esp', 'L-GND'))] : []),
      w(r('drv', 'OUT1'), r('m', 'M1')),
      w(r('drv', 'OUT2'), r('m', 'M2')),
    ],
  });

  test('no-common-ground: GND L298N tidak disatukan dengan GND ESP32', () => {
    expect(validateWiring(car(false)).find((x) => x.rule === 'no-common-ground')?.message).toMatch(/GND/);
    expect(rules(car(true))).toEqual([]);
  });

  test('servo-from-board: 12V L298N dari pin VIN board', () => {
    expect(rules(car(true, true))).toContain('servo-from-board');
  });

  test('servo-from-board: servo diberi 5V Uno lewat rail breadboard', () => {
    const c: Circuit = {
      parts: [P('uno', 'arduino-uno-r3'), P('rail', 'power-rail'), P('s', 'sg90')],
      wires: [w(r('uno', '5V'), r('rail', 'P+0')), w(r('s', '5V'), r('rail', 'P+3'))],
    };
    expect(validateWiring(c).map((x) => x.rule)).toEqual(['servo-from-board']);
    expect(validateWiring(c)[0].message).toMatch(/arus/i);
  });

  test('setiap peringatan menyebut pin yang terlibat', () => {
    for (const warn of validateWiring(ledOn('L-D34', false))) expect(warn.refs.length).toBeGreaterThan(0);
  });
});

describe('rangkaian bawaan proyek', () => {
  test('semua proyek bebas peringatan, kecuali satu servo kecil yang diberi daya dari board (disengaja)', async () => {
    const { listProjects } = await import('../../src/lib/loadProject');
    const servoFromBoard = new Set(['RK-012', 'RK-019', 'RK-021', 'RK-029', 'RK-037', 'RK-059', 'RK-075', 'RK-079', 'RK-083', 'RK-089', 'RK-107', 'RK-129', 'RK-148', 'RK-151']);
    for (const p of await listProjects()) {
      const expected = servoFromBoard.has(p.meta.code) ? ['servo-from-board'] : [];
      expect(rules(p.circuit), p.meta.code).toEqual(expected);
    }
  });
});

describe('RC522', () => {
  const rc = (vcc: string): Circuit => ({
    parts: [{ id: 'uno', type: 'arduino-uno-r3', x: 0, y: 0 }, { id: 'rfid', type: 'rc522', x: 0, y: 0 }],
    wires: [
      { from: { part: 'rfid', pin: '3V3' }, to: { part: 'uno', pin: vcc }, color: 'red' },
      { from: { part: 'rfid', pin: 'GND' }, to: { part: 'uno', pin: 'GND-1' }, color: 'black' },
    ],
  });
  test('pin 3.3V RC522 dicatu 5V diberi peringatan', () => {
    const warn = validateWiring(rc('5V')).find((x) => x.rule === '5v-into-3v3');
    expect(warn?.message).toContain('RC522');
    expect(warn?.refs).toContainEqual({ part: 'rfid', pin: '3V3' });
  });
  test('pin 3.3V RC522 dari 3V3 Uno aman', () => {
    expect(validateWiring(rc('3V3')).filter((x) => x.rule === '5v-into-3v3')).toEqual([]);
  });
  test('SDA RC522 di GPIO5 (SS bawaan VSPI) tidak dianggap beban strapping', () => {
    const c: Circuit = {
      parts: [{ id: 'esp', type: 'esp32-devkit-v1', x: 0, y: 0 }, { id: 'rfid', type: 'rc522', x: 0, y: 0 }],
      wires: [{ from: { part: 'rfid', pin: 'SDA' }, to: { part: 'esp', pin: 'R-D5' }, color: 'yellow' }],
    };
    expect(validateWiring(c).filter((x) => x.rule === 'strapping-load')).toEqual([]);
  });
});
