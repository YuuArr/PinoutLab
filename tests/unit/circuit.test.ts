import { describe, expect, test } from 'vitest';
import valid from '../fixtures/circuit-valid.json';
import { connectionRows, pinPosition, validateCircuit } from '../../src/circuit/resolve';
import type { Circuit } from '../../src/circuit/types';

const base = valid as Circuit;
const withWire = (wire: Circuit['wires'][number]): Circuit => ({ ...base, wires: [...base.wires, wire] });

describe('validateCircuit', () => {
  test('rangkaian valid tidak punya masalah', () => {
    expect(validateCircuit(base)).toEqual([]);
  });

  test('pin yang tidak ada dilaporkan dengan nama pin dan jenis part', () => {
    const issues = validateCircuit(withWire({ from: { part: 'uno', pin: 'D99' }, to: { part: 'rail', pin: 'P+1' }, color: 'red' }));
    expect(issues).toHaveLength(1);
    expect(issues[0].wireIndex).toBe(4);
    expect(issues[0].message).toContain('D99');
    expect(issues[0].message).toContain('arduino-uno-r3');
  });

  test('part instance yang tidak ada dilaporkan', () => {
    const issues = validateCircuit(withWire({ from: { part: 'x', pin: 'GND' }, to: { part: 'rail', pin: 'N-1' }, color: 'black' }));
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toContain('"x"');
  });
});

describe('connectionRows', () => {
  test('dua kabel dari satu pin GND menjadi dua baris', () => {
    const rows = connectionRows(base).filter((r) => r.from === 'Arduino GND');
    expect(rows).toHaveLength(2);
  });

  test('teks sambungan memakai nama pendek dan label silkscreen', () => {
    const row = connectionRows(base)[3];
    expect(row).toMatchObject({ n: 4, from: 'HC-SR04 Trig', to: 'Arduino ~9', color: 'yellow', colorName: 'Kuning' });
    expect(connectionRows(base)[0].to).toBe('Breadboard jalur +');
  });
});

describe('pinPosition', () => {
  test('mengikuti translate, rotate 90 dan scale seperti transform SVG', () => {
    // TRIG lokal = (212.3, 195) px; rotate(90): (x,y) -> (-y, x); scale 0.8; translate (800, 0)
    const p = pinPosition(base, { part: 'hc', pin: 'TRIG' });
    expect(p.x).toBeCloseTo(800 - 195 * 0.8, 6);
    expect(p.y).toBeCloseTo(212.3 * 0.8, 6);
  });

  test('part tanpa rotasi: posisi = posisi part + pin × 10', () => {
    const p = pinPosition(base, { part: 'rail', pin: 'P+0' });
    expect(p.x).toBeCloseTo(30.5, 6);
    expect(p.y).toBeCloseTo(627, 6);
  });
});
