import { arduinoUnoR3 } from '../boards/arduinoUnoR3';
import { atmega328pDip28 } from '../boards/atmega328pDip';
import { esp32DevkitV1 } from '../boards/esp32DevkitV1';
import { rpi4b } from '../boards/rpi4b';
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
  'arduino-uno-r3': arduinoUnoR3,
  'atmega328p-dip28': atmega328pDip28,
  'rpi4-b': rpi4b,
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
