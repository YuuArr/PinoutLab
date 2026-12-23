import type { Circuit, PinRef } from '../circuit/types';
import { BUTTON_INTERNAL } from '../parts/basic';
import { getPart } from '../parts/registry';

/**
 * Netlist digital sederhana:
 * - kabel dan sambungan internal (rail breadboard, kaki tombol) menyatukan pin menjadi satu net;
 * - resistor menghubungkan dua net dengan "biaya" 1 (lemah), sehingga driver langsung mengalahkannya.
 */
export interface Netlist {
  netOf(ref: PinRef): number;
  nets: PinRef[][];
  resistorEdges: [number, number][];
}

export interface Driver {
  net: number;
  level: 0 | 1;
  /** signal = keluaran pin/komponen; rail = catu daya, GND, atau pull-up/pull-down. */
  kind: 'signal' | 'rail';
  /** Biaya awal; pull-up internal = 1 (selemah resistor). */
  cost?: number;
  /** Penanda asal driver, mis. id pin board, untuk membaca PWM. */
  source?: string;
}

export interface NetLevel {
  level: 0 | 1;
  cost: number;
  driver: Driver;
}

const key = (r: PinRef) => `${r.part}\u0000${r.pin}`;

class UnionFind {
  private parent: number[] = [];
  add(): number {
    this.parent.push(this.parent.length);
    return this.parent.length - 1;
  }
  find(i: number): number {
    while (this.parent[i] !== i) {
      this.parent[i] = this.parent[this.parent[i]];
      i = this.parent[i];
    }
    return i;
  }
  union(a: number, b: number): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent[rb] = ra;
  }
}

/** Pasangan pin yang tersambung di dalam part itu sendiri. */
function internalLinks(type: string, pins: string[], pressed: boolean, key: number | undefined): string[][] {
  switch (type) {
    case 'power-rail':
      return [pins.filter((p) => p.startsWith('P+')), pins.filter((p) => p.startsWith('N-'))];
    case 'button-6mm':
      return pressed ? [['1a', '1b', '2a', '2b']] : BUTTON_INTERNAL;
    // Pin SDA/SCL di dekat AREF adalah jalur yang sama dengan A4/A5.
    case 'arduino-uno-r3':
      return [['SDA', 'A4'], ['SCL', 'A5']];
    case 'seven-seg':
      return [['COM1', 'COM2']];
    case 'joystick':
      return pressed ? [['SW', 'GND']] : [];
    case 'keypad-4x4':
      return pressed && key !== undefined && key >= 0 && key < 16 ? [[`R${Math.floor(key / 4) + 1}`, `C${(key % 4) + 1}`]] : [];
    default:
      return [];
  }
}

/** `keyOf`: tombol keypad yang sedang ditekan (0–15) per id part. */
export function buildNetlist(c: Circuit, pressed: ReadonlySet<string> = new Set(), keyOf: (partId: string) => number | undefined = () => undefined): Netlist {
  const uf = new UnionFind();
  const index = new Map<string, number>();
  const refs: PinRef[] = [];
  const idx = (r: PinRef): number => {
    const k = key(r);
    let i = index.get(k);
    if (i === undefined) {
      i = uf.add();
      index.set(k, i);
      refs.push(r);
    }
    return i;
  };

  for (const part of c.parts) {
    const pins = getPart(part.type).pins.map((p) => p.id);
    for (const pin of pins) idx({ part: part.id, pin });
    for (const group of internalLinks(part.type, pins, pressed.has(part.id), keyOf(part.id))) {
      for (let i = 1; i < group.length; i++) uf.union(idx({ part: part.id, pin: group[0] }), idx({ part: part.id, pin: group[i] }));
    }
  }
  for (const w of c.wires) uf.union(idx(w.from), idx(w.to));

  const netIdOfRoot = new Map<number, number>();
  const nets: PinRef[][] = [];
  const netOfIndex = refs.map((_, i) => {
    const root = uf.find(i);
    let n = netIdOfRoot.get(root);
    if (n === undefined) {
      n = nets.length;
      netIdOfRoot.set(root, n);
      nets.push([]);
    }
    nets[n].push(refs[i]);
    return n;
  });

  const netOf = (r: PinRef): number => {
    const i = index.get(key(r));
    if (i === undefined) throw new Error(`Pin ${r.part}.${r.pin} tidak ada di rangkaian.`);
    return netOfIndex[i];
  };

  const resistorEdges: [number, number][] = c.parts
    .filter((p) => p.type === 'resistor')
    .map((p) => [netOf({ part: p.id, pin: '1' }), netOf({ part: p.id, pin: '2' })]);

  return { netOf, nets, resistorEdges };
}

/** Driver lebih kuat: biaya kecil menang; bila seri, sinyal mengalahkan rail/pull. */
function stronger(a: NetLevel, b: NetLevel): boolean {
  if (a.cost !== b.cost) return a.cost < b.cost;
  return a.driver.kind === 'signal' && b.driver.kind === 'rail';
}

/** Level tiap net dari driver yang paling dekat (BFS lewat resistor). Net tanpa driver tidak dimasukkan. */
export function resolveLevels(n: Netlist, drivers: Driver[]): Map<number, NetLevel> {
  const adj = new Map<number, number[]>();
  for (const [a, b] of n.resistorEdges) {
    adj.set(a, [...(adj.get(a) ?? []), b]);
    adj.set(b, [...(adj.get(b) ?? []), a]);
  }
  const best = new Map<number, NetLevel>();
  const queue: number[] = [];
  const offer = (net: number, cand: NetLevel) => {
    const cur = best.get(net);
    if (!cur || stronger(cand, cur)) {
      best.set(net, cand);
      queue.push(net);
    }
  };
  for (const d of drivers) offer(d.net, { level: d.level, cost: d.cost ?? 0, driver: d });
  while (queue.length) {
    const net = queue.shift()!;
    const here = best.get(net)!;
    for (const next of adj.get(net) ?? []) offer(next, { ...here, cost: here.cost + 1 });
  }
  return best;
}
