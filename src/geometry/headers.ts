import { PITCH_MM, type PinDef, type Point } from './types';

export type PinSpec = Omit<PinDef, 'at'>;

/** Menyusun satu baris header berjarak `pitch` mulai dari `start`. */
export function headerRow(start: Point, dir: 'down' | 'right', specs: PinSpec[], pitch = PITCH_MM): PinDef[] {
  return specs.map((spec, i) => ({
    ...spec,
    at: dir === 'down' ? { x: start.x, y: start.y + i * pitch } : { x: start.x + i * pitch, y: start.y },
  }));
}
