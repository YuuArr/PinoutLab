import type { PartDef, PinDef } from '../geometry/types';
import { PITCH_MM } from '../geometry/types';

export const RAIL_HOLES = 12;
const FIRST_HOLE_X_MM = 3.05;
const PLUS_Y_MM = 2.7;
const MINUS_Y_MM = 5.3;

const holes = (prefix: 'P+' | 'N-', y: number, plus: boolean): PinDef[] =>
  Array.from({ length: RAIL_HOLES }, (_, i) => ({
    id: `${prefix}${i}`,
    label: plus ? '+' : '−',
    func: plus ? 'Jalur + breadboard (semua lubang di baris ini tersambung)' : 'Jalur − breadboard (semua lubang di baris ini tersambung)',
    kind: plus ? 'power' : 'ground',
    voltage: plus ? '5V' : 'none',
    at: { x: FIRST_HOLE_X_MM + i * PITCH_MM, y },
  }));

export const powerRail: PartDef = {
  id: 'power-rail',
  name: 'Jalur daya breadboard',
  size: { w: RAIL_HOLES * PITCH_MM + 4, h: 8 },
  pins: [...holes('P+', PLUS_Y_MM, true), ...holes('N-', MINUS_Y_MM, false)],
  source: 'Breadboard standar 830 lubang — jarak lubang 2.54 mm; jarak dua baris jalur daya dibulatkan.',
};
