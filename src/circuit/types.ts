import type { PartId, Point } from '../geometry/types';
import type { Rotation } from '../render/PartView';
import type { CarConfig } from '../sim/car';

export type WireColor = 'red' | 'black' | 'yellow' | 'green' | 'orange' | 'brown' | 'blue' | 'purple' | 'white';

/** `part` = id instance di dalam rangkaian, bukan jenis part. */
export interface PinRef {
  part: string;
  pin: string;
}

/** Posisi dalam px gambar rangkaian. */
export interface PlacedPart {
  id: string;
  type: PartId;
  x: number;
  y: number;
  rotation?: Rotation;
  scale?: number;
  /** Nilai komponen, mis. '220 Ω' untuk resistor. */
  props?: { value?: string };
}

/** `via` = titik belok kabel dalam px gambar rangkaian. */
export interface Wire {
  from: PinRef;
  to: PinRef;
  color: WireColor;
  via?: Point[];
}

export interface Circuit {
  parts: PlacedPart[];
  wires: Wire[];
  /** Rangkaian dipasang di mobil robot yang berjalan di arena. */
  car?: CarConfig;
}

export interface CircuitIssue {
  wireIndex: number;
  ref: PinRef;
  message: string;
}

export interface ConnectionRow {
  n: number;
  from: string;
  to: string;
  color: WireColor;
  colorName: string;
}

export const WIRE_HEX: Record<WireColor, string> = {
  red: '#D33A2C',
  black: '#1B1D20',
  yellow: '#E2B714',
  green: '#2E9E5B',
  orange: '#F08A24',
  brown: '#7A4A22',
  blue: '#2B5BD7',
  purple: '#7C4DFF',
  white: '#F4F4F2',
};

export const WIRE_NAME_ID: Record<WireColor, string> = {
  red: 'Merah',
  black: 'Hitam',
  yellow: 'Kuning',
  green: 'Hijau',
  orange: 'Oranye',
  brown: 'Cokelat',
  blue: 'Biru',
  purple: 'Ungu',
  white: 'Putih',
};
