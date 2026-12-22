import { describe, expect, test } from 'vitest';
import { addPart, movePart, removePart, removeWire } from '../../src/simulator/edit';
import type { Circuit } from '../../src/circuit/types';

const c: Circuit = {
  parts: [{ id: 'esp', type: 'esp32-devkit-v1', x: 0, y: 0 }, { id: 'led', type: 'led-5mm', x: 400, y: 0 }],
  wires: [
    { from: { part: 'esp', pin: 'R-D4' }, to: { part: 'led', pin: 'A' }, color: 'yellow', via: [{ x: 300, y: 10 }] },
    { from: { part: 'esp', pin: 'R-GND' }, to: { part: 'esp', pin: 'L-GND' }, color: 'black', via: [{ x: 5, y: 5 }] },
  ],
};

describe('edit rangkaian', () => {
  test('menggeser part membuat kabelnya lurus kembali, kabel lain tetap', () => {
    const m = movePart(c, 'led', 420, 30);
    expect(m.parts[1]).toMatchObject({ x: 420, y: 30 });
    expect(m.wires[0].via).toBeUndefined();
    expect(m.wires[1].via).toEqual([{ x: 5, y: 5 }]);
    expect(c.parts[1].x).toBe(400);
  });

  test('menghapus part ikut melepas kabelnya', () => {
    const m = removePart(c, 'led');
    expect(m.parts.map((p) => p.id)).toEqual(['esp']);
    expect(m.wires).toHaveLength(1);
  });

  test('melepas satu kabel', () => {
    expect(removeWire(c, 0).wires).toEqual([c.wires[1]]);
  });

  test('menambah part memberi id unik dan nilai bawaan resistor', () => {
    const a = addPart(c, 'led-5mm', 10, 20);
    expect(a.parts.at(-1)).toMatchObject({ id: 'led2', type: 'led-5mm', x: 10, y: 20 });
    const r = addPart(a, 'resistor', 0, 0);
    expect(r.parts.at(-1)).toMatchObject({ id: 'r', props: { value: '220 Ω' } });
  });
});

describe('chat Bluetooth', () => {
  test('print + println menjadi satu gelembung', async () => {
    const { appendBoardText } = await import('../../src/simulator/useEngine');
    let lines = appendBoardText([], 'OK ');
    lines = appendBoardText(lines, 'F');
    lines = appendBoardText(lines, '\r\n');
    lines = appendBoardText(lines, 'OK S\r\n');
    expect(lines.map((l) => l.text)).toEqual(['OK F\r\n', 'OK S\r\n']);
  });
});
