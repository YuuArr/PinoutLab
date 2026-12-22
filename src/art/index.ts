import type { PartId } from '../geometry/types';
import { atmegaArt } from './AtmegaArt';
import { esp32Art } from './Esp32Art';
import { hcsr04Art } from './Hcsr04Art';
import { powerRailArt } from './PowerRailArt';
import { rpi4Art } from './Rpi4Art';
import { sg90Art } from './Sg90Art';
import type { PartArt } from './types';
import { unoArt } from './UnoArt';

export const ART: Record<PartId, PartArt> = {
  'esp32-devkit-v1': esp32Art,
  'arduino-uno-r3': unoArt,
  'atmega328p-dip28': atmegaArt,
  'rpi4-b': rpi4Art,
  'hc-sr04': hcsr04Art,
  sg90: sg90Art,
  'power-rail': powerRailArt,
};
