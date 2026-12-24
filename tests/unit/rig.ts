import type { Circuit, PlacedPart, Wire } from '../../src/circuit/types';
import type { PartId } from '../../src/geometry/types';
import { SimBus } from '../../src/sim/bus';
import { MemoryInputs } from '../../src/sim/inputs';
import { withUsb } from './power';

/** Rangkaian Uno kecil untuk tes model komponen. */
export type Link = [string, string, string, string];

export function uno(parts: [string, PartId][], links: Link[]): { bus: SimBus; inputs: MemoryInputs } {
  const placed: PlacedPart[] = [{ id: 'uno', type: 'arduino-uno-r3', x: 0, y: 0 }, ...parts.map(([id, type]) => ({ id, type, x: 0, y: 0 }))];
  const wires: Wire[] = links.map(([a, ap, b, bp]) => ({ from: { part: a, pin: ap }, to: { part: b, pin: bp }, color: 'red' }));
  const c: Circuit = withUsb({ parts: placed, wires });
  const bus = new SimBus(c, 'uno');
  const inputs = new MemoryInputs();
  bus.inputs = inputs;
  return { bus, inputs };
}

export const power = (id: string, vcc = 'VCC', gnd = 'GND'): Link[] => [
  [id, vcc, 'uno', '5V'],
  [id, gnd, 'uno', 'GND-1'],
];

