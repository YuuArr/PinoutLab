import type { Circuit, PlacedPart } from '../circuit/types';
import type { PartId, Point } from '../geometry/types';

/** Awalan id part baru, mengikuti kebiasaan di file proyek. */
const ID_PREFIX: Partial<Record<PartId, string>> = {
  'led-5mm': 'led',
  resistor: 'r',
  'button-6mm': 'btn',
  buzzer: 'bz',
  potentiometer: 'pot',
  'hc-sr04': 'hc',
  sg90: 'servo',
  l298n: 'drv',
  'tt-motor': 'motor',
  'battery-2x18650': 'bat',
  'power-5v': 'psu',
  'usb-power': 'usb',
  'power-rail': 'rail',
};

const touches = (w: Circuit['wires'][number], id: string) => w.from.part === id || w.to.part === id;

/** Geser part. Titik belok kabel dipertahankan (seperti Fritzing): hanya ujung kabel yang ikut part. */
export function movePart(c: Circuit, id: string, x: number, y: number): Circuit {
  return { ...c, parts: c.parts.map((p) => (p.id === id ? { ...p, x, y } : p)) };
}

export function removePart(c: Circuit, id: string): Circuit {
  return { parts: c.parts.filter((p) => p.id !== id), wires: c.wires.filter((w) => !touches(w, id)) };
}

export function removeWire(c: Circuit, index: number): Circuit {
  return { ...c, wires: c.wires.filter((_, i) => i !== index) };
}

export function addPart(c: Circuit, type: PartId, x: number, y: number): Circuit {
  const base = ID_PREFIX[type] ?? type;
  const taken = new Set(c.parts.map((p) => p.id));
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}${n}`;
  const part: PlacedPart = { id, type, x: Math.round(x), y: Math.round(y), ...(type === 'resistor' ? { props: { value: '220 Ω' } } : {}) };
  return { ...c, parts: [...c.parts, part] };
}

type WireT = Circuit['wires'][number];

/** Ganti daftar titik belok satu kabel; daftar kosong membuat kabel lurus (tanpa `via`). */
function withVia(c: Circuit, index: number, via: (old: readonly Point[]) => Point[]): Circuit {
  return {
    ...c,
    wires: c.wires.map((w, i): WireT => {
      if (i !== index) return w;
      const next = via(w.via ?? []);
      if (next.length) return { ...w, via: next };
      const { via: _via, ...rest } = w;
      return rest;
    }),
  };
}

const at = (p: Point): Point => ({ x: Math.round(p.x), y: Math.round(p.y) });

/** Sisipkan titik belok di ruas `segment` (0 = ruas dari ujung awal kabel ke titik belok pertama). */
export function insertBend(c: Circuit, wire: number, segment: number, p: Point): Circuit {
  return withVia(c, wire, (v) => [...v.slice(0, segment), at(p), ...v.slice(segment)]);
}

export function moveBend(c: Circuit, wire: number, bend: number, p: Point): Circuit {
  return withVia(c, wire, (v) => v.map((q, i) => (i === bend ? at(p) : q)));
}

export function removeBend(c: Circuit, wire: number, bend: number): Circuit {
  return withVia(c, wire, (v) => v.filter((_, i) => i !== bend));
}

export function straightenWire(c: Circuit, wire: number): Circuit {
  return withVia(c, wire, () => []);
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Indeks ruas polyline yang paling dekat dengan titik p. */
export function nearestSegment(points: readonly Point[], p: Point): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const d = distToSegment(p, points[i], points[i + 1]);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** Tempelkan titik belok ke garis tegak/mendatar titik tetangga bila jaraknya di bawah `tol`. */
export function snapBend(p: Point, prev: Point, next: Point, tol: number): Point {
  const pick = (v: number, a: number, b: number) => {
    const da = Math.abs(v - a);
    const db = Math.abs(v - b);
    if (da <= tol && da <= db) return a;
    if (db <= tol) return b;
    return v;
  };
  return { x: pick(p.x, prev.x, next.x), y: pick(p.y, prev.y, next.y) };
}
