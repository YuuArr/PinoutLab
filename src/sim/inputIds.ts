import type { Circuit } from '../circuit/types';

/** Id masukan tambahan per jenis part: satu part bisa punya lebih dari satu nilai slider. */
const EXTRA: Partial<Record<string, string[]>> = {
  dht22: ['h'],
  joystick: ['x', 'y'],
};

/** Semua id masukan (tombol/slider) sebuah rangkaian, untuk memori bersama UI ↔ worker. */
export function inputIds(c: Circuit): string[] {
  return c.parts.flatMap((p) => [p.id, ...(EXTRA[p.type] ?? []).map((k) => `${p.id}.${k}`)]);
}
