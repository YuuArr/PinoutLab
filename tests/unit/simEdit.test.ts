import { describe, expect, test } from 'vitest';
import { addPart, insertBend, moveBend, movePart, nearestSegment, removeBend, removePart, removeWire, snapBend, straightenWire } from '../../src/simulator/edit';
import type { Circuit } from '../../src/circuit/types';

const c: Circuit = {
  parts: [{ id: 'esp', type: 'esp32-devkit-v1', x: 0, y: 0 }, { id: 'led', type: 'led-5mm', x: 400, y: 0 }],
  wires: [
    { from: { part: 'esp', pin: 'R-D4' }, to: { part: 'led', pin: 'A' }, color: 'yellow', via: [{ x: 300, y: 10 }] },
    { from: { part: 'esp', pin: 'R-GND' }, to: { part: 'esp', pin: 'L-GND' }, color: 'black', via: [{ x: 5, y: 5 }] },
  ],
};

describe('edit rangkaian', () => {
  test('menggeser part mempertahankan titik belok kabel (seperti Fritzing)', () => {
    const m = movePart(c, 'led', 420, 30);
    expect(m.parts[1]).toMatchObject({ x: 420, y: 30 });
    expect(m.wires[0].via).toEqual([{ x: 300, y: 10 }]);
    expect(m.wires).toBe(c.wires);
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

describe('titik belok kabel', () => {
  test('menyisipkan titik belok di ruas tertentu, data lama tidak berubah', () => {
    const a = insertBend(c, 0, 1, { x: 350, y: 40 });
    expect(a.wires[0].via).toEqual([{ x: 300, y: 10 }, { x: 350, y: 40 }]);
    const b = insertBend(a, 0, 0, { x: 100, y: 0 });
    expect(b.wires[0].via).toEqual([{ x: 100, y: 0 }, { x: 300, y: 10 }, { x: 350, y: 40 }]);
    expect(c.wires[0].via).toEqual([{ x: 300, y: 10 }]);
    expect(insertBend({ ...c, wires: [{ ...c.wires[0], via: undefined }] }, 0, 0, { x: 1, y: 2 }).wires[0].via).toEqual([{ x: 1, y: 2 }]);
  });

  test('memindah dan menghapus titik belok; titik terakhir dihapus membuat kabel lurus', () => {
    const m = moveBend(c, 0, 0, { x: 310, y: 20 });
    expect(m.wires[0].via).toEqual([{ x: 310, y: 20 }]);
    const r = removeBend(m, 0, 0);
    expect(r.wires[0].via).toBeUndefined();
    expect(r.wires[1]).toBe(c.wires[1]);
  });

  test('meluruskan kabel membuang semua titik belok', () => {
    expect(straightenWire(c, 1).wires[1].via).toBeUndefined();
    expect(straightenWire(c, 1).wires[0]).toBe(c.wires[0]);
  });

  test('ruas terdekat dari titik klik', () => {
    const pts = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];
    expect(nearestSegment(pts, { x: 50, y: 3 })).toBe(0);
    expect(nearestSegment(pts, { x: 97, y: 60 })).toBe(1);
  });

  test('titik belok menempel lurus ke tetangganya bila cukup dekat', () => {
    const prev = { x: 0, y: 0 };
    const next = { x: 200, y: 100 };
    expect(snapBend({ x: 4, y: 96 }, prev, next, 8)).toEqual({ x: 0, y: 100 });
    expect(snapBend({ x: 50, y: 50 }, prev, next, 8)).toEqual({ x: 50, y: 50 });
    expect(snapBend({ x: 197.4, y: 3 }, prev, next, 8)).toEqual({ x: 200, y: 0 });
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
