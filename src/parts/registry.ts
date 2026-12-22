import { esp32DevkitV1 } from '../boards/esp32DevkitV1';
import type { PartDef, PartId, PinDef } from '../geometry/types';

export class UnknownPinError extends Error {
  constructor(
    public readonly partId: string,
    public readonly pinId: string,
  ) {
    super(`Part "${partId}" tidak punya pin "${pinId}".`);
    this.name = 'UnknownPinError';
  }
}

const PARTS: Partial<Record<PartId, PartDef>> = {
  'esp32-devkit-v1': esp32DevkitV1,
};

export function getPart(id: PartId): PartDef {
  const part = PARTS[id];
  if (!part) throw new Error(`Part "${id}" belum terdaftar.`);
  return part;
}

export function findPin(part: PartDef, pinId: string): PinDef {
  const pin = part.pins.find((p) => p.id === pinId);
  if (!pin) throw new UnknownPinError(part.id, pinId);
  return pin;
}
