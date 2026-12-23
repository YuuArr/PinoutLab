// Rangkaian dengan dua board yang berjalan bersama: sambungan Serial antar board dan pembagian komponen.
import type { Circuit, PinRef } from '../circuit/types';
import { getPart } from '../parts/registry';
import { atmegaPinId } from './boardPins';
import type { ByteStream } from './inputs';
import { buildNetlist, type Netlist } from './netlist';
import type { EngineBoard } from './protocol';

/** Keluaran UART worker: 'serial' = Serial/USART0, 'uart2' = Serial2 ESP32. */
export type UartOut = 'serial' | 'uart2';

interface UartPins {
  tx: Partial<Record<UartOut, string>>;
  rx: Partial<Record<ByteStream, string>>;
}

/** Pin TX/RX tiap mesin. Pi belum punya UART di simulator. */
export const UART_PINS: Partial<Record<EngineBoard, UartPins>> = {
  uno: { tx: { serial: 'D1' }, rx: { serial: 'D0' } },
  atmega328p: { tx: { serial: atmegaPinId('D', 1)! }, rx: { serial: atmegaPinId('D', 0)! } },
  esp32: { tx: { serial: 'R-TX0', uart2: 'R-TX2' }, rx: { serial: 'R-RX0', serial2: 'R-RX2' } },
};

export interface BoardRef {
  id: string;
  engine: EngineBoard;
}

export interface SerialLink {
  from: string;
  out: UartOut;
  to: string;
  in: ByteStream;
}

/** Dua net tersambung langsung atau lewat satu resistor (mis. pembagi tegangan 5V → 3.3V). */
function linked(n: Netlist, a: number, b: number): boolean {
  if (a === b) return true;
  return n.resistorEdges.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/** Sambungan TX board satu ke RX board lain. */
export function serialLinks(c: Circuit, boards: BoardRef[]): SerialLink[] {
  const n = buildNetlist(c);
  const links: SerialLink[] = [];
  for (const a of boards) {
    for (const b of boards) {
      if (a.id === b.id) continue;
      const pa = UART_PINS[a.engine];
      const pb = UART_PINS[b.engine];
      if (!pa || !pb) continue;
      for (const [out, tx] of Object.entries(pa.tx) as [UartOut, string][]) {
        for (const [inp, rx] of Object.entries(pb.rx) as [ByteStream, string][]) {
          if (linked(n, n.netOf({ part: a.id, pin: tx }), n.netOf({ part: b.id, pin: rx }))) links.push({ from: a.id, out, to: b.id, in: inp });
        }
      }
    }
  }
  return links;
}

/**
 * Board pemilik tiap komponen: board yang paling dekat lewat kabel, resistor, dan komponen lain.
 * Ground dan pin board lain tidak dilewati. Seri → board pertama.
 */
export function partOwners(c: Circuit, boardIds: string[]): Record<string, string> {
  const n = buildNetlist(c);
  const groundNets = new Set<number>();
  for (const p of c.parts) {
    for (const pin of getPart(p.type).pins) if (pin.kind === 'ground') groundNets.add(n.netOf({ part: p.id, pin: pin.id }));
  }
  const pinsOf = (id: string): PinRef[] => {
    const part = c.parts.find((p) => p.id === id)!;
    return getPart(part.type).pins.map((pin) => ({ part: id, pin: pin.id }));
  };
  const partsOnNet = n.nets.map((refs) => [...new Set(refs.map((r) => r.part))]);
  for (const [x, y] of n.resistorEdges) {
    // Resistor ikut "di" kedua net, supaya jalur lewat resistor terhitung.
    const r = n.nets[x].find((ref) => c.parts.find((p) => p.id === ref.part)?.type === 'resistor' && n.netOf({ part: ref.part, pin: ref.pin === '1' ? '2' : '1' }) === y);
    if (r) partsOnNet[y].push(r.part);
  }
  const dist = boardIds.map((b) => {
    const d = new Map<string, number>([[b, 0]]);
    let frontier = [b];
    for (let step = 1; frontier.length; step++) {
      const next: string[] = [];
      for (const id of frontier) {
        for (const ref of pinsOf(id)) {
          const net = n.netOf(ref);
          if (groundNets.has(net)) continue;
          for (const other of partsOnNet[net]) {
            if (d.has(other) || boardIds.includes(other)) continue;
            d.set(other, step);
            next.push(other);
          }
        }
      }
      frontier = next;
    }
    return d;
  });
  const owners: Record<string, string> = {};
  for (const p of c.parts) {
    if (boardIds.includes(p.id)) {
      owners[p.id] = p.id;
      continue;
    }
    let best = 0;
    dist.forEach((d, i) => {
      if ((d.get(p.id) ?? Infinity) < (dist[best].get(p.id) ?? Infinity)) best = i;
    });
    owners[p.id] = boardIds[best];
  }
  return owners;
}
