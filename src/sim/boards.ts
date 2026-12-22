import type { PartId } from '../geometry/types';

export type CompileBoard = 'esp32' | 'uno' | 'atmega328p';

/** Board di rangkaian → target server kompilasi. Raspberry Pi menjalankan Python, tanpa kompilasi. */
export const COMPILE_BOARD: Partial<Record<PartId, CompileBoard>> = {
  'esp32-devkit-v1': 'esp32',
  'arduino-uno-r3': 'uno',
  'atmega328p-dip28': 'atmega328p',
};
