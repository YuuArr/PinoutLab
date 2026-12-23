import type { Circuit } from '../../src/circuit/types';
import { getPart } from '../../src/parts/registry';

/** Colokkan adaptor USB 5V ke board pertama yang punya soket USB (rangkaian uji dibuat ringkas tanpa daya). */
export function withUsb(c: Circuit): Circuit {
  const board = c.parts.find((p) => getPart(p.type).pins.some((pin) => pin.kind === 'usb'));
  if (!board || c.parts.some((p) => p.type === 'usb-power')) return c;
  return {
    parts: [...c.parts, { id: 'usb', type: 'usb-power', x: 0, y: 0 }],
    wires: [...c.wires, { from: { part: 'usb', pin: 'USB' }, to: { part: board.id, pin: 'USB' }, color: 'white' }],
  };
}
