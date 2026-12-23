import type { Circuit, PlacedPart } from '../circuit/types';
import type { PartId } from '../geometry/types';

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

/** Geser part; titik belok kabel yang menempel dibuang supaya kabel tetap menyambung lurus. */
export function movePart(c: Circuit, id: string, x: number, y: number): Circuit {
  return {
    parts: c.parts.map((p) => (p.id === id ? { ...p, x, y } : p)),
    wires: c.wires.map((w) => {
      if (!touches(w, id) || !w.via) return w;
      const { via: _via, ...rest } = w;
      return rest;
    }),
  };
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
